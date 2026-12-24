// Design-review fixtures only. Never import this module into an agent runner or API.
import type { AiAgent } from './agents';
export type PreviewSkill = { id: string; title: string; description: string; kind: 'skill' | 'workflow'; status: 'review' | 'approved' | 'disabled'; version: number };
export type PreviewKnowledge = { skills: PreviewSkill[]; sources: string[]; tools: string[]; activity: string[] };
export type PreviewStore = Record<AiAgent['id'], PreviewKnowledge>;
const examples: Record<Exclude<AiAgent['id'], 'ava'>, [string, string, string]> = {
  sage: ['Prioritize weekly growth actions', 'Turn practice goals into a reviewable weekly plan.', 'Growth planning guide.pdf'],
  webster: ['Review website accessibility', 'Check page structure, contrast and calls to action.', 'Website review checklist.pdf'],
  maildred: ['Prepare a referral follow-up', 'Draft a warm follow-up; sending always needs approval.', 'Referral outreach guide.pdf'],
  revi: ['Draft a thoughtful review response', 'Acknowledge feedback without disclosing patient information.', 'Review response guidelines.pdf'],
  desi: ['Prepare an intake checklist', 'Organize missing information without making clinical decisions.', 'Intake checklist.pdf'],
};
export function createPreviewStore(): PreviewStore {
  const make = (id: Exclude<AiAgent['id'], 'ava'>): PreviewKnowledge => {
    const [title, description, source] = examples[id];
    return { skills: [{ id: `${id}-example`, title, description, kind: 'skill', status: 'review', version: 1 }], sources: [source], tools: [], activity: ['Example candidate extracted from a sample source. Review required before activation.'] };
  };
  return { ava: { skills: [], sources: [], tools: [], activity: [] }, sage: make('sage'), webster: make('webster'), maildred: make('maildred'), revi: make('revi'), desi: make('desi') };
}
export type PreviewChange = { kind: 'review'; id: string; status: PreviewSkill['status'] } | { kind: 'source'; name: string } | { kind: 'tool'; name: string; enabled: boolean };
export function changePreview(store: PreviewStore, agent: AiAgent['id'], change: PreviewChange): PreviewStore {
  if (agent === 'ava') return store;
  const current = store[agent];
  const next = { ...current, activity: [...current.activity] };
  if (change.kind === 'review') {
    next.skills = current.skills.map(s => s.id === change.id ? { ...s, status: change.status } : s);
    next.activity.unshift(`Example review: candidate ${change.status}. No live agent changed.`);
  } else if (change.kind === 'source') {
    next.sources = Array.from(new Set([...current.sources, change.name]));
    next.activity.unshift(`Example import: ${change.name}. No content uploaded or indexed.`);
  } else {
    next.tools = change.enabled ? Array.from(new Set([...current.tools, change.name])) : current.tools.filter(t => t !== change.name);
    next.activity.unshift(`Example tool ${change.enabled ? 'assignment' : 'revocation'}: ${change.name}. No account connected.`);
  }
  return { ...store, [agent]: next };
}
export const PREVIEW_STATES = ['Ready', 'Empty', 'Uploading', 'Extracting', 'Indexing', 'Syncing', 'Partial', 'Failed', 'Outdated', 'Needs review', 'Revoked', 'Authentication required'] as const;
export type PreviewState = typeof PREVIEW_STATES[number];
export const PREVIEW_MESSAGES: Record<PreviewState, string> = {
  Ready: '', Empty: 'Start with one trusted source. Nothing is available to this agent yet.',
  Uploading: 'Example: transferring a source. The previous approved knowledge remains available.',
  Extracting: 'Example: reading the source and preserving its page references.',
  Indexing: 'Example: preparing searchable content. Not yet available for retrieval.',
  Syncing: 'Example: checking the pinned repository revision for changes.',
  Partial: 'Example: some pages could not be read. Review the import report before accepting this source.',
  Failed: 'Example: the source could not be processed. Existing approved knowledge is unchanged.',
  Outdated: 'Example: the source changed. Review the new version before replacing approved knowledge.',
  'Needs review': 'Example: a candidate is ready for evaluation and human review, not activation.',
  Revoked: 'Example: access was revoked. Dependent capabilities are disabled.',
  'Authentication required': 'Example: authorization expired. Reconnect before using this capability.',
};
