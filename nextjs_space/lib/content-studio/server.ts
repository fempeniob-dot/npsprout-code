import { createHash, randomUUID } from 'node:crypto';
import { Prisma, type StudioDraft } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import type { ContentItem } from '@/lib/advanced/content';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import type { EngineReport } from '@/lib/content-engine/types';
import { StudioError, liveChecks, transition, type StudioCommand } from './contracts';
import { practiceSnapshot } from './facts';
import { isInternalEmail } from '@/lib/internal-access';

export type Db = Prisma.TransactionClient;
export const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export async function requireStudio() {
  const session = await auth();
  if (!session?.user?.email) throw new StudioError(401, 'Sign in to use Content Studio.');
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, role: true } });
  if (!user || user.role !== 'admin' || !isInternalEmail(session.user.email)) throw new StudioError(403, 'Content Studio is currently an admin-only pilot.');
  return user.id;
}
export function studioFailure(error: unknown) {
  if (error instanceof StudioError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError || error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid input. Check the required fields and allowed values.' }, { status: 400 });
  if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) return NextResponse.json({ error: 'Another request changed this record. Reload before retrying.' }, { status: 409 });
  console.error('[content-studio]', error instanceof Error ? error.name : 'unknown error');
  return NextResponse.json({ error: 'Content Studio could not complete that request. Your saved drafts are unchanged.' }, { status: 500 });
}
export async function loadFacts(userId: string, db: Db = prisma): Promise<PracticeFacts> {
  const user = await db.user.findUnique({ where: { id: userId }, include: { practiceProfile: true } });
  if (!user) throw new StudioError(404, 'Account not found.');
  return practiceSnapshot(user, user.practiceProfile);
}
export const payload = (row: StudioDraft) => ({ ...(row.payload as unknown as ContentItem), id: row.id, version: row.version });
export function presented(row: StudioDraft, facts: PracticeFacts, recent: ContentItem[] = []) {
  const item = payload(row);
  const stale = !!row.approvalFactsHash && row.approvalFactsHash !== hash(facts);
  const visible = stale && item.status === 'ready_to_post' ? { ...item, status: 'needs_review' as const, approval: undefined, dismissed: {}, pulledBackReason: 'Practice information changed; review this draft again' } : item;
  return { ...visible, archived: row.archived, factsChanged: stale, flags: liveChecks(visible, facts, recent) };
}
export async function createDraft(db: Db, userId: string, input: { title: string; body: string; channel: string; engine?: EngineReport }, facts: PracticeFacts, legacyKey?: string) {
  const id = randomUUID();
  const at = new Date().toISOString();
  const item: ContentItem = { id, kind: input.channel === 'gbp' ? 'gbp' : 'social', channel: input.channel as ContentItem['channel'], title: input.title, body: input.body, scheduledFor: at, status: 'needs_review', version: 1, source: 'manual', dismissed: {}, history: [{ at, actor: facts.clinicianName, action: legacyKey ? 'Copied legacy text; approval not imported' : 'Draft created', version: 1 }], ...(input.engine ? { engine: input.engine } : {}) };
  return db.studioDraft.create({ data: { id, userId, channel: input.channel, payload: json(item), factsHash: hash(facts), legacyKey,
    revisions: { create: { version: 1, payload: json(item), hash: hash(item) } }, events: { create: { version: 1, action: legacyKey ? 'legacy_import' : 'create', actorId: userId } } } });
}
export async function applyCommand(db: Db, userId: string, command: StudioCommand) {
  await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  await db.$queryRaw`SELECT id FROM "PracticeProfile" WHERE "userId" = ${userId} FOR SHARE`;
  const row = await db.studioDraft.findFirst({ where: { id: command.id, userId } });
  if (!row) throw new StudioError(404, 'Draft not found.');
  if (row.version !== command.expectedVersion) throw new StudioError(409, 'This draft changed. Reload before retrying.');
  if (row.archived && command.action !== 'restore') throw new StudioError(409, 'Restore this archived draft before changing it.');
  if (!row.archived && command.action === 'restore') throw new StudioError(409, 'This draft is not archived.');
  const facts = await loadFacts(userId, db);
  let item = payload(row);
  const stale = !!row.approvalFactsHash && row.approvalFactsHash !== hash(facts);
  if (stale && item.status === 'ready_to_post') item = { ...item, status: 'needs_review', approval: undefined, dismissed: {}, pulledBackReason: 'Practice information changed' };
  if (command.action === 'restore') {
    const waiting = await db.studioDraft.count({ where: { userId, status: 'needs_review', archived: false } });
    if (waiting >= 10) throw new StudioError(409, 'Review or archive drafts before restoring more.');
  }
  if (['copy', 'export', 'mark_posted'].includes(command.action)) {
    const approval = item.approval ? await db.studioApproval.findUnique({ where: { draftId_version: { draftId: row.id, version: item.approval.version } } }) : null;
    if (!approval || approval.hash !== hash({ title: item.title, body: item.body, channel: item.channel }) || approval.factsHash !== hash(facts)) throw new StudioError(409, 'Practice information or draft text changed. Reload and approve again before posting.');
  }
  const recentRows = await db.studioDraft.findMany({ where: { userId, status: { in: ['ready_to_post', 'posted'] } }, orderBy: { updatedAt: 'desc' }, take: 20 });
  const next = transition(item, command, facts, new Date().toISOString(), liveChecks(item, facts, recentRows.map(payload)));
  const changed = await db.studioDraft.updateMany({ where: { id: row.id, userId, version: row.version }, data: { version: next.version, status: next.status, payload: json(next), factsHash: hash(facts), approvalFactsHash: next.approval ? hash(facts) : null, archived: command.action === 'archive' ? true : command.action === 'restore' ? false : row.archived } });
  if (changed.count !== 1) throw new StudioError(409, 'Another request changed this draft. Reload before retrying.');
  await db.studioRevision.create({ data: { draftId: row.id, version: next.version, payload: json(next), hash: hash(next) } });
  await db.studioAuditEvent.create({ data: { draftId: row.id, version: next.version, actorId: userId, action: stale ? `facts_changed:${command.action}` : command.action } });
  if (command.action === 'approve') await db.studioApproval.create({ data: { draftId: row.id, version: next.version, reviewerId: userId, hash: hash({ title: next.title, body: next.body, channel: next.channel }), factsHash: hash(facts), attested: true, reasons: json(next.dismissed) } });
  return { item: next, facts };
}

export const engineLabel = (report: EngineReport) => report.status === 'reviewing' ? 'Editorial review running' : report.status === 'failed' ? 'Editorial review failed' : report.status === 'skipped' ? 'Editorial checks (no reviewer)' : `Editorial review ${report.score ?? '?'}/100${report.blocking ? ' (blocked)' : ' (passed)'}`;

// Attaches a Blog Best report to a draft, optionally replacing the body with the
// repaired text. Version-guarded: if the clinician edited the draft while the
// review ran, the report is attached with a note and the text is left alone.
export async function setEngineReport(db: Db, userId: string, id: string, expectedVersion: number, report: EngineReport, body?: string) {
  const row = await db.studioDraft.findFirst({ where: { id, userId } });
  if (!row) return null;
  const item = payload(row);
  const terminal = ['posted', 'rejected'].includes(item.status) || row.archived;
  let nextBody = body;
  if ((row.version !== expectedVersion || terminal) && body !== undefined && body !== item.body) {
    report = { ...report, note: [report.note, 'The draft changed while the review ran; the reviewed text was not applied. Re-run the review after editing.'].filter(Boolean).join(' ') };
    nextBody = undefined;
  }
  const at = new Date().toISOString();
  const changedBody = nextBody !== undefined && nextBody !== item.body;
  const version = row.version + 1;
  let next: ContentItem = { ...item, engine: report };
  if (changedBody) next = { ...next, body: nextBody!, status: 'needs_review', approval: undefined, dismissed: {} };
  next = { ...next, version, history: [...next.history, { at, actor: 'Editorial review', action: `${engineLabel(report)}${changedBody ? `; text repaired in ${report.rounds} round${report.rounds === 1 ? '' : 's'}` : ''}`, version }].slice(-100) };
  const changed = await db.studioDraft.updateMany({ where: { id: row.id, userId, version: row.version }, data: { version, status: next.status, payload: json(next), ...(changedBody ? { approvalFactsHash: null } : {}) } });
  if (changed.count !== 1) throw new StudioError(409, 'Another request changed this draft. Reload before retrying.');
  await db.studioRevision.create({ data: { draftId: row.id, version, payload: json(next), hash: hash(next) } });
  await db.studioAuditEvent.create({ data: { draftId: row.id, version, actorId: userId, action: 'engine_review' } });
  return next;
}
