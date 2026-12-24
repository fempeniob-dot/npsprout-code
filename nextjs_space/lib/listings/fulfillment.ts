import { Prisma } from '@prisma/client';
import { submissionPacket } from './submission-packet';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { getPublisher, type Publisher } from '@/lib/listings/registry';
import { CHANNEL_BY_SLUG } from '@/lib/listings/directory-channels';
import { loadMasterProfile, getOrCreateCopyPack, getOrCreatePublisherCopy, trackedLink } from '@/lib/listings/server';
import { resolveFields, profileHash } from '@/lib/listings/copy-pack';
import { mergePack } from '@/lib/listings/publisher-specs';
import { runDirectAudit, type EvidenceRow } from '@/lib/listings/direct-audit';
import { logListingEvents, type ListingActorType, type ListingEventInput } from '@/lib/listings/events';
import { notifyPracticeListingUpdate } from '@/lib/listings/notify';
import { OPEN_ASSIST_STATUSES, matchTeamMember, type TeamMember } from '@/lib/listings/auto-assign';

/** Shared directory-fulfillment logic used by the Admin Hub ops portal and the rep workspace. */
export const ASSIST_STATUSES = OPEN_ASSIST_STATUSES;
export const QUEUE_STATUSES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted', 'live', 'paused', 'not_started'];
export const SLA_KEY = 'listings_sla_days';
export const REPS_KEY = 'listings_reps';
export const PAUSED_KEY = 'listings_paused';
export const DEFAULT_SLA_DAYS = 5;
export const DAY = 86400000;

/** Generic paste-ready fields for directory channels that have no publisher-specific SOP in the registry. */
export const GENERIC_FIELDS: Publisher['fields'] = [
  { source: 'profile.practiceName', label: 'Practice / business name' },
  { source: 'pack.tagline', label: 'Tagline', limit: 60 },
  { source: 'pack.short150', label: 'Short description', limit: 150 },
  { source: 'pack.about500', label: 'About / bio', limit: 500 },
  { source: 'profile.phone', label: 'Phone' },
  { source: 'link', label: 'Website / appointment link' },
  { source: 'pack.specialtyTags', label: 'Specialties (one per line)' },
  { source: 'pack.serviceList', label: 'Services (one per line)' },
  { source: 'profile.insurancePanels', label: 'Insurance accepted' },
];

/** Resolve a ListingStatus.platform slug to publisher metadata from either namespace (SOP registry or directory channels). */
export function resolvePublisher(slug: string): Publisher | null {
  const reg = getPublisher(slug);
  if (reg) return reg;
  const ch = CHANNEL_BY_SLUG[slug];
  if (!ch) return null;
  return {
    slug: ch.slug, name: ch.name, tier: ch.tier === 'paid' ? 'B' : 'C', wave: 2, lane: 'assisted', minPlan: ch.tier === 'free' ? 'free' : 'starter',
    claimUrl: ch.domain ? `https://${ch.domain}` : '', claimLabel: `Open ${ch.name}`, domains: ch.domain ? [ch.domain] : [], cost: ch.tier === 'paid' ? 'Paid' : 'Free',
    estMinutes: 15, trafficWeight: 3, telehealthOk: true, why: ch.description, steps: [], fields: GENERIC_FIELDS, acceptsLink: true,
  };
}

export async function readSettings() {
  const [slaCfg, repsCfg] = await Promise.all([
    prisma.adminConfig.findUnique({ where: { key: SLA_KEY } }),
    prisma.adminConfig.findUnique({ where: { key: REPS_KEY } }),
  ]);
  const slaRaw = Number(slaCfg?.value);
  const slaDays = Number.isFinite(slaRaw) && slaRaw >= 1 && slaRaw <= 60 ? Math.round(slaRaw) : DEFAULT_SLA_DAYS;
  const reps = Array.isArray(repsCfg?.value) ? (repsCfg!.value as unknown[]).map((r) => String(r).trim()).filter(Boolean).slice(0, 30) : [];
  return { slaDays, reps };
}

export async function readPaused(): Promise<string[]> {
  const cfg = await prisma.adminConfig.findUnique({ where: { key: PAUSED_KEY } });
  return Array.isArray(cfg?.value) ? (cfg!.value as unknown[]).map(String) : [];
}

function round1(n: number | null) {
  return n == null ? null : Math.round(n * 10) / 10;
}

export const QUEUE_ROW_INCLUDE = Prisma.validator<Prisma.ListingStatusInclude>()({
  user: { select: { id: true, name: true, firstName: true, lastName: true, email: true, plan: true, createdAt: true, outreachProvisionedMailbox: { select: { emailAddress: true, status: true } }, practiceProfile: { select: { practiceName: true, phone: true, website: true, bookingLink: true, serviceCities: true, licenseStates: true, states: true, listingSlug: true, bio: true, specialties: true, streetAddress: true, zipCode: true, officeZip: true, hasHeadshot: true, topSpecialties: true, credentials: true, npi: true, licenseNumber: true, suite: true, insurancePanels: true, insurances: true, feeModels: true, feeModel: true, education: true, certifications: true, languages: true, ageGroups: true, deliveryModes: true, acceptingNewPatients: true, officeHours: true } } } },
});
export type QueueRowRecord = Prisma.ListingStatusGetPayload<{ include: typeof QUEUE_ROW_INCLUDE }>;

/** Shape one ListingStatus row for the ops queue / rep workspace (QueueRow on the client). */
export function toQueueRow(q: QueueRowRecord, ctx: { now: number; slaDays: number; paused: string[]; origin: string }) {
  const pub = resolvePublisher(q.platform);
  const u = q.user;
  const pp = u.practiceProfile;
  const ageDays = q.assistRequestedAt ? (ctx.now - q.assistRequestedAt.getTime()) / DAY : null;
  const isOpen = ASSIST_STATUSES.includes(q.status);
  const completeness = [pp?.practiceName, pp?.phone, pp?.website || pp?.bookingLink, pp?.serviceCities?.length, (pp?.licenseStates?.length || pp?.states?.length), pp?.bio, pp?.specialties?.length, pp?.streetAddress || pp?.zipCode || pp?.officeZip].filter(Boolean).length;
  return {
    id: q.id, userId: u.id, publisher: q.platform, publisherName: pub?.name || q.platform, tier: pub?.tier || null, estMinutes: pub?.estMinutes || null,
    packet: submissionPacket(u, pp, q.accountEmail),
    accountEmail: q.accountEmail,
    status: q.status, lane: q.lane, assistRequestedAt: q.assistRequestedAt, assistAssignee: q.assistAssignee, assigneeUserId: q.assigneeUserId, assignedAt: q.assignedAt, assistNotes: q.assistNotes, npUpdate: q.npUpdate, npNote: q.npNote, profileUrl: q.profileUrl, markedLiveAt: q.markedLiveAt, updatedAt: q.updatedAt, lastSeenAt: q.lastSeenAt,
    ageDays: ageDays == null ? null : round1(ageDays),
    overdue: isOpen && ageDays != null && ageDays > ctx.slaDays,
    publisherPaused: ctx.paused.includes(q.platform),
    np: { name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || u.email, email: u.email, provisionedEmail: u.outreachProvisionedMailbox?.emailAddress || null, provisionedEmailActive: u.outreachProvisionedMailbox?.status === 'active', plan: u.plan, memberSince: u.createdAt, practiceName: pp?.practiceName, phone: pp?.phone, website: pp?.website, bookingLink: pp?.bookingLink, city: pp?.serviceCities?.[0] || null, hasHeadshot: !!pp?.hasHeadshot, states: pp?.licenseStates?.length ? pp.licenseStates : pp?.states || [], completeness: Math.round((completeness / 8) * 100) },
    trackedLink: pp?.listingSlug ? trackedLink(ctx.origin, pp.listingSlug, q.platform) : null,
  };
}

type UpdatableRow = { lane?: string; id: string; userId: string; platform: string; status: string; assistAssignee: string | null; assigneeUserId?: string | null; assistNotes: string | null; npUpdate: string | null; profileUrl: string | null; markedLiveAt: Date | null };

/**
 * Turn an edit request into a ListingStatus patch + timeline events.
 * Assigning by name links the matching team login (assigneeUserId) so the rep sees it under "My tasks".
 */
export function buildQueueUpdate(row: UpdatableRow, body: any, actor: string, actorType: ListingActorType = 'admin', team: TeamMember[] = []) {
  const data: any = {};
  const events: ListingEventInput[] = [];
  const base = { userId: row.userId, publisher: row.platform, actor, actorType };
  const nextUrl = typeof body.profileUrl === 'string' ? body.profileUrl.trim() : (row.profileUrl || '');
  if (row.lane === 'assisted' && ((body.status === 'live' && row.status !== 'live') || (row.status === 'live' && typeof body.profileUrl === 'string' && nextUrl !== row.profileUrl))) {
    const pub = resolvePublisher(row.platform);
    let valid = false;
    try {
      const url = new URL(nextUrl);
      valid = url.protocol === 'https:' && !url.username && !url.password && !!pub?.domains.some(d => {
        const host = d.replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '').toLowerCase();
        return url.hostname === host || url.hostname.endsWith(`.${host}`);
      }) && url.pathname !== '/';
    } catch { /* invalid URL */ }
    if (!valid) throw new Error('Live listings need a valid HTTPS profile URL on this directory, not its homepage.');
    if (body.liveConfirmed !== true) throw new Error('Live listings need staff confirmation that this exact profile URL is live and belongs to the member.');
    data.verifiedAt = new Date(); data.verifiedBy = 'staff'; data.lastAuditFound = true;
    data.evidence = { checked: true, found: true, foundUrl: nextUrl, snapshotAt: data.verifiedAt.toISOString(), method: 'staff_manual', nameMatch: 'match', phoneMatch: 'unknown', addressMatch: 'unknown', note: `Profile URL manually confirmed by ${actor}` };
    events.push({ ...base, kind: 'verified', note: 'Staff manually confirmed the live member profile URL.' });
  }
  if (typeof body.status === 'string' && QUEUE_STATUSES.includes(body.status) && body.status !== row.status) {
    data.status = body.status;
    if (body.status === 'live') {
      // §3.4 guardrail: "live" must point at a real profile URL. Staff may override with a written reason, which is logged.
      const nextUrl = typeof body.profileUrl === 'string' ? body.profileUrl.trim() : (row.profileUrl || '');
      const overrideNote = typeof body.overrideNote === 'string' ? body.overrideNote.trim().slice(0, 500) : '';
      if (!nextUrl) {
        if (overrideNote.length < 5) throw new Error('Live listings need the live profile URL. Paste it, or add an override note explaining why there is none.');
        events.push({ ...base, kind: 'override', note: overrideNote });
      }
      data.markedLiveAt = row.markedLiveAt || new Date();
    }
    if (body.status === 'not_started') { data.lane = 'self'; data.assistRequestedAt = null; data.assistAssignee = null; data.assigneeUserId = null; data.assignedAt = null; }
    events.push({ ...base, kind: 'status', fromStatus: row.status, toStatus: body.status });
  }
  if (typeof body.assistAssignee === 'string' && data.status !== 'not_started') {
    const next = body.assistAssignee.trim().slice(0, 80) || null;
    const nextUserId: string | null = typeof body.assigneeUserId === 'string' ? body.assigneeUserId : body.assigneeUserId === null ? null : matchTeamMember(team, next)?.id ?? null;
    if (next !== (row.assistAssignee || null) || nextUserId !== (row.assigneeUserId ?? null)) {
      data.assistAssignee = next;
      data.assigneeUserId = next ? nextUserId : null;
      data.assignedAt = next ? new Date() : null;
      if (next !== (row.assistAssignee || null)) events.push({ ...base, kind: 'assigned', note: next || 'Unassigned' });
    }
  }
  if (typeof body.assistNotes === 'string') {
    const next = body.assistNotes.slice(0, 2000) || null;
    if (next !== (row.assistNotes || null)) { data.assistNotes = next; events.push({ ...base, kind: 'note', note: next }); }
  }
  if (typeof body.npUpdate === 'string') {
    const next = body.npUpdate.slice(0, 1000) || null;
    if (next !== (row.npUpdate || null)) { data.npUpdate = next; events.push({ ...base, kind: 'np_update', note: next }); }
  }
  if (typeof body.profileUrl === 'string') {
    const next = body.profileUrl.trim().slice(0, 500) || null;
    if (next !== (row.profileUrl || null)) { data.profileUrl = next; if (next) events.push({ ...base, kind: 'live_url', note: next }); }
  }
  return { data, events };
}

/** Email the practice when the team posts a progress note or the listing goes live. Never blocks the save. */
export function notifyPracticeForChange(row: { userId: string; platform: string; status: string; profileUrl: string | null }, data: Record<string, any>) {
  const publisherName = resolvePublisher(row.platform)?.name || row.platform;
  const wentLive = data.status === 'live' && row.status !== 'live';
  const jobs: Promise<unknown>[] = [];
  if (wentLive) {
    jobs.push(recordEvent(row.userId, ACTIVATION_EVENTS.LISTING_LIVE, { publisher: row.platform }));
    jobs.push(notifyPracticeListingUpdate({ userId: row.userId, publisherName, kind: 'live', profileUrl: (data.profileUrl as string | undefined) ?? row.profileUrl }));
  } else if (typeof data.npUpdate === 'string' && data.npUpdate.trim()) {
    jobs.push(notifyPracticeListingUpdate({ userId: row.userId, publisherName, kind: 'np_update', npUpdate: data.npUpdate }));
  }
  return Promise.all(jobs).then(() => undefined);
}

/** Paste-ready fields, SOP steps, evidence and timeline for one practice × directory. Null when the directory is unknown. */
export async function buildRepView(userId: string, publisherSlug: string, origin: string, options: { tailored?: boolean } = {}) {
  const pub = resolvePublisher(publisherSlug);
  if (!userId || !pub) return null;
  const request = await prisma.listingStatus.findUnique({ where: { userId_platform: { userId, platform: publisherSlug } } });
  if (request?.lane === 'assisted' && !options.tailored) {
    const [member, timeline] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, include: { practiceProfile: true } }),
      prisma.listingEvent.findMany({ where: { userId, publisher: publisherSlug }, orderBy: { createdAt: 'desc' }, take: 40 }),
    ]);
    if (!member) return null;
    const packet = submissionPacket(member, member.practiceProfile, request.accountEmail);
    return { fields: packet.fields, packet, steps: [...packet.teamTasks, ...pub.steps], claimUrl: pub.claimUrl, timeline,
      profile: member.practiceProfile ?? {}, evidence: request.evidence, verifiedAt: request.verifiedAt, verifiedBy: request.verifiedBy,
      napScore: request.napScore, lastAuditFound: request.lastAuditFound, profileUrl: request.profileUrl,
      copyMeta: { source: 'saved_facts', tailored: false, generatedAt: null, model: null, postFixes: [], retries: 0, stale: false } };
  }
  const { mp, raw, slug } = await loadMasterProfile(userId);
  let pack = null;
  try { pack = (await getOrCreateCopyPack(userId, mp, false)).pack; } catch { pack = null; }
  // §3.3: tailored per-directory copy (validated against the publisher's real limits). Generated on first open, cached afterwards.
  const copyMeta: { tailored: boolean; generatedAt: string | null; model: string | null; postFixes: string[]; retries: number; stale: boolean; error?: string } = { tailored: false, generatedAt: null, model: null, postFixes: [], retries: 0, stale: false };
  let merged = pack;
  if (pack) {
    try {
      const { record } = await getOrCreatePublisherCopy(userId, mp, pub.slug, false);
      if (record) { merged = mergePack(pack, record); Object.assign(copyMeta, { tailored: true, generatedAt: record.generatedAt, model: record.model, postFixes: record.postFixes, retries: record.retries, stale: record.profileHash !== profileHash(mp) }); }
    } catch (e: any) { console.error('[listings rep view] publisher copy failed', e); copyMeta.error = e?.message || 'Tailored copy unavailable'; }
  }
  const fields = resolveFields(pub, merged, raw, trackedLink(origin, slug, pub.slug));
  const [timeline, statusRow] = await Promise.all([
    prisma.listingEvent.findMany({ where: { userId, publisher: pub.slug }, orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.listingStatus.findUnique({ where: { userId_platform: { userId, platform: pub.slug } }, select: { evidence: true, verifiedAt: true, verifiedBy: true, napScore: true, lastAuditFound: true, profileUrl: true } }).catch(() => null),
  ]);
  return {
    fields, steps: pub.steps, claimUrl: pub.claimUrl, timeline, profile: { ...raw, states: mp.states, specialties: mp.specialties, bio: mp.bio },
    evidence: statusRow?.evidence ?? null, verifiedAt: statusRow?.verifiedAt ?? null, verifiedBy: statusRow?.verifiedBy ?? null, napScore: statusRow?.napScore ?? null, lastAuditFound: statusRow?.lastAuditFound ?? null, profileUrl: statusRow?.profileUrl ?? null,
    copyMeta,
  };
}

/** §3.4 "Verify now": re-check one directory against the live web and store the evidence on the row. */
export async function verifyListingRow(row: { id: string; userId: string; platform: string; profileUrl: string | null }, actor: string, actorType: ListingActorType) {
  const { mp, raw } = await loadMasterProfile(row.userId);
  const knownUrls: Record<string, string> = row.profileUrl ? { [row.platform]: row.profileUrl } : {};
  const { evidence } = await runDirectAudit({ name: mp.displayName, practiceName: mp.practiceName, phone: mp.phone, address: raw.address, city: mp.city, state: mp.states?.[0], zip: raw.zip, knownUrls, publishers: [row.platform] });
  const ev: EvidenceRow | undefined = evidence[0];
  const patch: any = { evidence: ev as any, verifiedAt: new Date(), verifiedBy: 'staff' };
  if (ev?.checked) { patch.lastAuditFound = ev.found; patch.lastAuditAt = new Date(); if (typeof ev.napScore === 'number') patch.napScore = ev.napScore; if (ev.found && ev.foundUrl && !row.profileUrl) patch.profileUrl = ev.foundUrl; }
  const updated = await prisma.listingStatus.update({ where: { id: row.id }, data: patch });
  const summary = !ev?.checked ? `could not be checked automatically${ev?.error ? ` (${ev.error})` : ''}` : ev.found ? `found live${typeof ev.napScore === 'number' ? ` · NAP ${ev.napScore}%` : ''}` : 'not found on the directory';
  await logListingEvents([{ userId: row.userId, publisher: row.platform, kind: 'verified', actor, actorType, note: summary }]);
  return { updated, ev: ev ?? null, summary };
}

/** Rewrite the tailored copy for one directory. Throws when the directory has no tailored-copy spec. */
export async function regenerateListingCopy(row: { userId: string; platform: string }, actor: string, actorType: ListingActorType) {
  const { mp } = await loadMasterProfile(row.userId);
  const { record } = await getOrCreatePublisherCopy(row.userId, mp, row.platform, true);
  if (!record) throw new Error('This directory has no tailored-copy spec yet.');
  await logListingEvents([{ userId: row.userId, publisher: row.platform, kind: 'copy_regenerated', actor, actorType, note: record.postFixes.length ? `${record.postFixes.length} field(s) auto-trimmed to fit` : null }]);
  return record;
}
