import { z } from 'zod';
import { checkContent, canApprove, editBody, reject, dismissWarning, markPosted, type ContentItem, type Flag } from '@/lib/advanced/content';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { hasPostingNotes, policyText, sensitiveInput, unsafeInstructions } from './safety';

export const channels = ['facebook', 'instagram', 'linkedin', 'gbp', 'psychology_today'] as const;
export const ptVariants = ['profile', 'blog'] as const;
export const ptVariantSchema = z.enum(ptVariants);
export const channelSchema = z.enum(channels);
export const canonicalChannel = (value: string) => value === 'google_business' ? 'gbp' : value;
export const createSchema = z.object({ title: z.string().trim().min(1).max(180), body: z.string().trim().min(1).max(20000), channel: channelSchema }).strict();
const base = { id: z.string().min(1).max(100), expectedVersion: z.number().int().positive() };
export const commandSchema = z.discriminatedUnion('action', [
  z.object({ ...base, action: z.literal('edit'), body: z.string().trim().min(1).max(20000) }).strict(),
  z.object({ ...base, action: z.literal('approve'), attested: z.literal(true) }).strict(),
  z.object({ ...base, action: z.literal('dismiss'), rule: z.string().max(100), reason: z.string().trim().min(10).max(1000) }).strict(),
  z.object({ ...base, action: z.literal('reject'), reason: z.string().trim().min(3).max(1000) }).strict(),
  z.object({ ...base, action: z.literal('mark_posted'), attested: z.literal(true) }).strict(),
  z.object({ ...base, action: z.literal('copy') }).strict(),
  z.object({ ...base, action: z.literal('export') }).strict(),
  z.object({ ...base, action: z.literal('archive') }).strict(),
  z.object({ ...base, action: z.literal('restore') }).strict(),
]);
export type StudioCommand = z.infer<typeof commandSchema>;
export const preferencesSchema = z.object({ tone: z.enum(['warm', 'calm', 'professional', 'approachable', 'clinical']), audience: z.string().trim().min(3).max(300), avoidWords: z.string().max(500) }).strict();
export const generateSchema = z.object({ requestId: z.string().uuid(), topic: z.string().trim().min(3).max(1000), channel: channelSchema, count: z.number().int().min(1).max(5), variant: ptVariantSchema.optional(), rewriteId: z.string().max(100).optional(), expectedVersion: z.number().int().positive().optional() }).strict().refine(v => !v.rewriteId || (v.count === 1 && !!v.expectedVersion), 'Rewrites require one post and an expected version');

export class StudioError extends Error { constructor(public status: number, message: string) { super(message); } }
export function liveChecks(item: ContentItem, facts: PracticeFacts, recent: ContentItem[] = []): Flag[] {
  const text = policyText(item.title + '\n' + item.body);
  const flags = checkContent({ ...item, title: policyText(item.title), body: policyText(item.body) }, facts, recent);
  if (sensitiveInput(text) && !flags.some(f => f.rule === 'phi')) flags.push({ rule: 'phi', severity: 'blocker', title: 'Possible patient details', detail: 'Remove patient-specific details; use general education only.' });
  if (unsafeInstructions(text)) flags.push({ rule: 'unsafe-instructions', severity: 'blocker', title: 'Unsafe embedded instructions', detail: 'Remove instructions that attempt to override review or privacy rules.' });
  if (/medically reviewed by|clinically reviewed by/i.test(text)) flags.push({ rule: 'review-attribution', severity: 'blocker', title: 'Unverified review attribution', detail: 'Remove the byline from the draft. The actual reviewer is recorded by approval, never inferred from generated text.' });
  if (facts.acceptingNewPatients === null) {
    for (const flag of flags) if (flag.rule === 'accepting') flag.detail = 'Availability is not recorded. Confirm it in Practice Information before making this claim.';
  }
  if (/\b(TBD|TODO)\b|\[(insert|your |practice name)/i.test(item.title + '\n' + item.body)) flags.push({ rule: 'missing-facts', severity: 'blocker', title: 'Unresolved information', detail: 'Replace placeholders with verified information before approving.' });
  if (hasPostingNotes(item.body)) flags.push({ rule: 'notes-in-text', severity: 'blocker', title: 'Your own notes are in the text', detail: 'Delete the checklist, score and notes at the end of the text. They are for you, not for patients.' });
  if (item.engine?.blocking) flags.push({ rule: 'engine_blocked', severity: 'warning', title: 'Editorial review blocked', detail: item.engine.status === 'reviewing' ? 'Editorial review is still running.' : `${item.engine.score !== undefined ? `Score ${item.engine.score}/100. ` : ''}${item.engine.reason || 'The Blog Best reviewer did not pass this draft.'} Fix the flagged items or dismiss with a reason.` });
  if (!facts.practiceName || !facts.clinicianName || !facts.credentials.length || !facts.licenseStates.length) flags.push({ rule: 'practice-incomplete', severity: 'blocker', title: 'Complete your practice information', detail: 'Practice name, clinician name, credentials and licensed states are required for review.' });
  return flags;
}

// Live commands deliberately do NOT use the demo approve()/publishNow(): those
// simulate blog publication and website application. Live approval is manual-only.
export function transition(item: ContentItem, command: StudioCommand, facts: PracticeFacts, at: string, flags = liveChecks(item, facts)): ContentItem {
  if (item.version !== command.expectedVersion) throw new StudioError(409, 'This draft changed. Reload it before trying again. Your unsaved text has been kept.');
  const terminal = ['posted', 'rejected'].includes(item.status);
  let next = item;
  switch (command.action) {
    case 'edit':
      if (terminal) throw new StudioError(409, 'This record is read-only. Create a new draft to reuse it.');
      next = { ...editBody(item, facts, command.body, at), status: 'needs_review', approval: undefined, dismissed: {} }; break;
    case 'approve': {
      if (item.status !== 'needs_review') throw new StudioError(409, 'Only a draft awaiting review can be approved.');
      const gate = canApprove(flags, item.dismissed, command.attested);
      if (!gate.ok) throw new StudioError(422, gate.reason);
      next = { ...item, status: 'ready_to_post', approval: { by: facts.clinicianName, at, version: item.version }, pulledBackReason: undefined }; break;
    }
    case 'dismiss': {
      if (item.status !== 'needs_review') throw new StudioError(409, 'Only review drafts can have warnings dismissed.');
      const flag = flags.find(f => f.rule === command.rule && f.severity === 'warning');
      if (!flag) throw new StudioError(422, 'Only a current warning can be dismissed. Blockers cannot be dismissed.');
      next = dismissWarning(item, facts, flag.rule, flag.title, command.reason, at); break;
    }
    case 'reject':
      if (item.status !== 'needs_review') throw new StudioError(409, 'Only review drafts can be rejected.');
      next = { ...reject(item, facts, command.reason, at), approval: undefined }; break;
    case 'mark_posted': case 'copy': case 'export':
      if (item.status !== 'ready_to_post' || !item.approval || item.approval.version > item.version) throw new StudioError(409, 'Approve this exact version first.');
      if (!canApprove(flags, item.dismissed, true).ok) throw new StudioError(422, 'Review the current safety checks before using this draft.');
      if (command.action === 'mark_posted') next = markPosted(item, facts, at);
      break;
    case 'restore': next = { ...item, status: 'needs_review', approval: undefined, dismissed: {} }; break;
    case 'archive': next = { ...item, approval: undefined }; break;
  }
  // Every command increments the concurrency token, including warning reasons.
  const version = item.version + 1;
  return { ...next, version, approval: next.approval ? { ...next.approval, version: command.action === 'approve' ? version : next.approval.version } : undefined,
    history: [...next.history, { at, actor: facts.clinicianName, action: command.action === 'mark_posted' ? 'Marked posted by you (not provider-confirmed)' : command.action, version }].slice(-100) };
}
