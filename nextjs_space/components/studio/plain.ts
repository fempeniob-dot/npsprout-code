// What a saved draft needs, in plain words, and which button fixes it. Pure: no React, no network.
import { CHANNEL_META, MEDICATIONS, openFlags, type ContentItem, type Flag } from '@/lib/advanced/content';
import { US_STATES, type PracticeFacts } from '@/lib/advanced/mock-data';

export type StudioItem = ContentItem & { archived: boolean; flags: Flag[]; factsChanged: boolean };
export const POSTING = ['facebook', 'instagram', 'linkedin', 'gbp', 'psychology_today'] as const;
export type Posting = (typeof POSTING)[number];
export const REVIEW_LIMIT_MS = 300000;

/** facts: open practice facts. fill: type the missing fact. text: change the words. check: run the writing check again. wait: it is running now. */
export type Fix = 'facts' | 'fill' | 'text' | 'check' | 'wait';
export interface Issue {
  rule: string; must: boolean; fix: Fix; short: string; title: string; detail: string;
  /** What Revi is asked to change. Without it, Revi is not offered: the member has to fix it. */
  note?: string;
  /** Finishes "Why should … stay?". Only a warning can stay. */
  keep?: string;
  mark?: RegExp;
}

/** A rewrite keeps what the draft already is. The form for new drafts has no say in it. */
export const rewriteVariant = (item: Pick<ContentItem, 'engine'>): 'blog' | 'profile' => (item.engine?.mode === 'pt_blog' ? 'blog' : 'profile');

const listed = (values: string[]) => values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (value: string) => new RegExp(`\\b${escape(value).replace(/[-\s]/g, '[-\\s]?')}\\b`, 'i');
const GAP = /\[(?:TBD|TODO|insert|your |practice name)[^\]]*\]|\b(?:TBD|TODO)\b/i;
export const stateNames = (facts: PracticeFacts | null) => listed((facts?.licenseStates || []).map(code => US_STATES[code] || code));
export const insurerNames = (facts: PracticeFacts | null) => listed(facts?.insurances || []);

/** The text was edited after the last writing check, so its score is about older words. */
export function scoreIsOld(item: ContentItem) {
  const last = (test: (entry: ContentItem['history'][number]) => boolean) => item.history.reduce((at, entry, i) => (test(entry) ? i : at), -1);
  return !!item.engine && last(entry => entry.action === 'edit') > last(entry => entry.actor === 'Editorial review');
}
export const beingChecked = (item: ContentItem, now = Date.now()) => item.engine?.status === 'reviewing' && !scoreIsOld(item) && now - new Date(item.engine.startedAt).getTime() < REVIEW_LIMIT_MS;

function fromFlag(flag: Flag, item: StudioItem, facts: PracticeFacts): Issue {
  const must = flag.severity === 'blocker', base = { rule: flag.rule, must, fix: 'text' as Fix };
  const [kind, ...rest] = flag.rule.split('-'), about = rest.join('-');
  if (kind === 'insurance') return { ...base, short: `Mentions ${about}, which is not in your practice facts`, title: `${about} is not in your practice facts.`,
    detail: facts.insurances.length ? `You accept ${insurerNames(facts)}.` : 'You have not added any insurance yet.', note: `Take out ${about}.${facts.insurances.length ? ` I accept ${insurerNames(facts)}.` : ''}`, mark: word(about) };
  if (flag.rule === 'state-nationwide') return { ...base, short: 'Offers care everywhere', title: 'This offers care everywhere.', detail: `You are licensed in ${stateNames(facts)}.`, note: `Do not offer care nationwide. I am licensed in ${stateNames(facts)} only.`, mark: /\b(nationwide|all 50 states|anywhere in the (?:US|country))\b/i };
  if (kind === 'state') { const state = US_STATES[about] || about; return { ...base, short: `Mentions ${state}, where you are not licensed`, title: `You are not licensed in ${state}.`, detail: `Your practice facts list ${stateNames(facts)}.`, note: `Take out ${state}. I am licensed in ${stateNames(facts)} only.`, mark: word(state) }; }
  if (kind === 'cred') { const title = about.replace(/"/g, ''); return { ...base, short: `Uses the title ${title}`, title: `${title} is not one of your titles.`, detail: `Your practice facts list ${listed(facts.credentials)}.`, note: `Do not use the title ${title}. Say psychiatric nurse practitioner.`, mark: word(title) }; }
  switch (flag.rule) {
    case 'practice-incomplete': return { ...base, fix: 'facts', short: 'Practice facts are missing', title: 'Your practice facts are not complete.', detail: 'Add your name, practice name, credentials and licensed states first.' };
    case 'missing-facts': return { ...base, fix: 'fill', short: 'A fact is missing in the text', title: 'A fact is missing here.', detail: 'Revi does not guess, so please fill it in.', mark: GAP };
    case 'phi': return { ...base, short: 'May describe a patient', title: 'This may describe a patient.', detail: 'Take it out, or say it in a general way.' };
    case 'unsafe-instructions': return { ...base, short: 'Has instructions that do not belong in a post', title: 'Part of this is not for a post.', detail: 'Take out the instructions about rules, passwords or approvals.' };
    case 'notes-in-text': return { ...base, short: 'Your own notes are in the text', title: 'Your own notes are in the text.', detail: 'Delete the checklist, score and notes at the end. They are for you, not for patients.', mark: /^(?:Profile field checklist \(|Score: |- \[ \] )[^\n]*/m };
    case 'review-attribution': return { ...base, short: 'Says who reviewed it', title: 'This says who reviewed it.', detail: 'Take that line out. Your approval is saved for you.', note: 'Take out the line that says who reviewed it.', mark: /(?:medically|clinically) reviewed by[^\n.]*/i };
    case 'guarantee': return { ...base, short: 'Promises a result', title: 'This promises a result.', detail: 'Say what you offer, not what will happen.', note: 'Take out any promise of a result.', mark: /\b(guarantee[ds]?|cure[ds]?|100% (?:effective|success)|permanently (?:fix|end)|will (?:fix|cure|eliminate) your)\b/i };
    case 'accepting': return { ...base, short: 'Says you take new patients', title: 'This says you take new patients.', detail: facts.acceptingNewPatients === null ? 'Your practice facts do not say so yet.' : 'Your practice facts say you do not right now.', note: 'Do not say that I take new patients.', mark: /\b(accepting|taking|welcoming) new (patients|clients)\b/i };
    case 'crisis-988': return { ...base, short: 'Talks about a crisis without the 988 line', title: 'Add the 988 line.', detail: 'A post about a crisis must say: If you are in crisis, call or text 988.', note: 'Add this line: If you are in crisis, call or text 988.' };
    case 'medication': { const name = MEDICATIONS.find(item2 => word(item2).test(item.body)); return { ...base, short: 'Names a specific medication', title: 'This names a medication.', detail: 'It can read as promotion. Keep it general if you can.', note: 'Take out the medication name.', keep: 'this medication name', mark: name ? word(name) : undefined }; }
    case 'superlative': return { ...base, short: 'Makes a claim that needs proof', title: 'This claim needs proof.', detail: 'Words like best or leading need proof. Say something specific and true.', note: 'Take out words like best or leading.', keep: 'this claim', mark: /(?:\b(?:best|number one|top[- ]rated|leading|world[- ]class)\b|#1)/i };
    case 'advice': return { ...base, short: 'Gives medical advice without a note', title: 'This reads like medical advice.', detail: 'Make it general, and add a line that says it is educational, not medical advice.', note: 'Make the advice general, not personal. Add this line: This is educational, not medical advice.', keep: 'this advice' };
    case 'testimonial': return { ...base, short: 'Reads like a patient review', title: 'This reads like a patient review.', detail: 'Take it out, unless the patient signed an authorization to use it in your marketing. State rules may limit it further.', note: 'Take out the part that reads like a patient review.', keep: 'this part' };
    case 'dr-title': return { ...base, short: 'Says Dr. without nurse practitioner', title: 'If you use Dr., say nurse practitioner next to your name, so patients are not misled.', detail: 'Rules on using Dr. differ by state, so check yours.', note: 'Say nurse practitioner next to the title Dr.', keep: 'this title', mark: /\bDr\.?\s+[A-Z]\w*/ };
    case 'similar': return { ...base, short: 'Very close to a recent post', title: 'This is very close to a recent post.', detail: 'Try a different angle, or keep it if you mean to repeat it.', note: 'Use a different angle. This is too close to a recent post.', keep: 'this post' };
    case 'length': return { ...base, short: `Too long for ${CHANNEL_META[item.channel].label}`, title: `This is too long for ${CHANNEL_META[item.channel].label}.`, detail: `It has ${item.body.length.toLocaleString('en-US')} characters. The limit is ${CHANNEL_META[item.channel].limit.toLocaleString('en-US')}.`, note: `Make it shorter than ${CHANNEL_META[item.channel].limit} characters.`, keep: 'the full length' };
    case 'engine_blocked': return fromCheck(item, base);
    default: return { ...base, short: flag.title, title: `${flag.title.replace(/\.$/, '')}.`, detail: flag.detail, note: flag.title, ...(must ? {} : { keep: 'this part' }) };
  }
}

function fromCheck(item: StudioItem, base: { rule: string; must: boolean; fix: Fix }): Issue {
  const engine = item.engine!, keep = 'the draft as it is';
  if (scoreIsOld(item)) return { ...base, fix: 'check', short: 'The writing check is from before your change', title: 'You changed the text.', detail: 'The writing check is still from before, so check it again.', keep };
  if (engine.status === 'failed') return { ...base, fix: 'check', short: 'The writing check did not finish', title: 'The writing check did not finish.', detail: 'Your draft is safe. Run the check again.', keep: 'the draft without a check' };
  const fixes = (engine.verdict?.issues || []).map(issue => issue.fix).filter(Boolean).slice(0, 3).join(' '), why = engine.reason || '';
  return { ...base, short: engine.score === undefined ? 'The writing check found a problem' : 'The writing check did not pass', title: engine.score === undefined ? 'The writing check found a problem.' : `The writing score is ${engine.score}. Aim for 90.`,
    detail: why, note: (fixes || why || 'Make the writing clearer.').slice(0, 700), keep };
}

/** Everything between this draft and approval, in the order to fix it. Matches the server: when this is empty, approval is allowed. */
export function issuesOf(item: StudioItem, facts: PracticeFacts, now = Date.now()): Issue[] {
  if (item.status !== 'needs_review' || item.archived) return [];
  if (beingChecked(item, now)) return [{ rule: 'checking', must: true, fix: 'wait', short: 'The writing check is still running', title: 'The writing is being checked.', detail: 'This page updates by itself.' }];
  const { blockers, warnings } = openFlags(item.flags, item.dismissed), order: Record<Fix, number> = { wait: 0, facts: 1, text: 2, fill: 3, check: 5 };
  const rank = (issue: Issue) => (issue.rule === 'engine_blocked' ? 6 : issue.must ? order[issue.fix] : 4);
  return [...blockers, ...warnings].map(flag => fromFlag(flag, item, facts)).sort((a, b) => rank(a) - rank(b));
}
export const kept = (item: StudioItem, facts: PracticeFacts) => openFlags(item.flags, item.dismissed).dismissedWarnings.map(flag => ({ ...fromFlag(flag, item, facts), reason: item.dismissed[flag.rule] }));
/** One note for Revi with every open point Revi may fix. */
export const noteFor = (issues: Issue[]) => issues.map(issue => issue.note).filter(Boolean).join(' ').slice(0, 1000);

export const needsNewOk = (item: StudioItem) => item.status === 'needs_review' && (item.factsChanged || /practice information/i.test(item.pulledBackReason || ''));
export const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : '');
export function stateLine(item: StudioItem, facts: PracticeFacts | null): { text: string; need: boolean } {
  const calm = (text: string) => ({ text, need: false });
  if (item.archived) return calm('Archived');
  if (item.status === 'ready_to_post') return calm('Approved');
  if (item.status === 'posted') return calm(`You said you posted it ${day(item.postedAt)}`.trim());
  if (item.status === 'rejected') return calm('Rejected');
  const issues = facts ? issuesOf(item, facts) : [];
  if (issues[0]?.fix === 'wait') return calm('Being checked');
  if (issues.length) return { text: `${issues.length} to check`, need: true };
  return needsNewOk(item) ? { text: 'Needs a new OK', need: true } : calm('Ready for your OK');
}
export const placeOf = (item: ContentItem) => CHANNEL_META[item.channel].label + (item.channel !== 'psychology_today' ? '' : rewriteVariant(item) === 'blog' ? ' blog post' : ' directory profile');
export const kindOf = (item: ContentItem) => (item.channel !== 'psychology_today' ? 'post' : rewriteVariant(item) === 'blog' ? 'blog post' : 'profile');
export const waitingDrafts = (items: StudioItem[]) => items.filter(item => !item.archived && item.status === 'needs_review');
export const readyDrafts = (items: StudioItem[]) => items.filter(item => !item.archived && item.status === 'ready_to_post');

/** Splits the text around the first words an issue is about. */
export function marked(text: string, mark?: RegExp): [string, string, string] | null {
  const hit = mark && text.match(mark);
  return hit && hit.index !== undefined && hit[0] ? [text.slice(0, hit.index), hit[0], text.slice(hit.index + hit[0].length)] : null;
}

/** Posting is always done by the member, so a request to post gets a clear answer instead of a draft. */
export const asksToPost = (text: string) => /^\W*(?:please\s+|can you\s+|could you\s+)*(?:post|publish|schedule|share)\b|\b(?:post|publish|schedule|share)\s+(?:it|this|that|these|them)\b/i.test(text);
export function placeIn(text: string): Posting | null {
  return /instagram/i.test(text) ? 'instagram' : /linkedin/i.test(text) ? 'linkedin' : /google/i.test(text) ? 'gbp' : /psychology today/i.test(text) ? 'psychology_today' : /facebook/i.test(text) ? 'facebook' : null;
}

export type Limit = 'full' | 'limit' | 'off';
/** Which screen a refusal from the server belongs to. */
export function limitFor(status: number, message: string): Limit | null {
  if (status === 429) return 'limit';
  if (status === 503) return 'off';
  return status === 409 && /limited to 10|exceed 10|queue filled|before restoring more/i.test(message) ? 'full' : null;
}
export const LIMIT_LINE: Record<Limit, string> = {
  full: '10 drafts are waiting, and that is the most you can have. Approve, reject or archive one first.',
  limit: 'Revi can write again in an hour. You can still edit the text yourself.',
  off: 'Revi cannot write right now. You can still edit the text yourself.',
};

export interface Revision { version: number; payload: ContentItem; createdAt: string }
/** Newest first. Steps that left the words alone (approving, copying, checking) are folded into the text they were about. */
export function textVersions(revisions: Revision[]): Revision[] {
  return revisions.filter((revision, i) => revisions[i + 1]?.payload.body !== revision.payload.body);
}
