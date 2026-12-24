/**
 * List operations for the site assistant — add / remove / reorder ONE item in a
 * repeatable section (FAQ, services, "what to expect"). Pure and cycle-free: it
 * imports nothing from the capability registry, so the validator and tests can
 * reuse it. Testimonials are deliberately excluded (patients' own words, managed
 * in Reviews) and processSteps is excluded (stored but never rendered).
 */

export type ListOp = 'add' | 'remove' | 'move';
export const LIST_OP_FIELDS = ['faqItems', 'servicesList', 'whatToExpect', 'servicesContent'] as const;
export type ListField = typeof LIST_OP_FIELDS[number];

export interface ListOpInput {
  field: string;
  op: ListOp;
  /** 0-based item to remove or move. */
  index?: number;
  /** Destination for add/move: an index, or 'top' / 'bottom'. */
  to?: number | 'top' | 'bottom';
  /** New item for add. */
  item?: any;
}

export type ListOpResult =
  | { ok: true; patch: Record<string, any>; targets: string[]; label: string }
  | { ok: false; error: string };

const clean = (s: unknown, max: number): string =>
  typeof s === 'string' ? s.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '';

const FIELD_SECTION: Record<string, string> = {
  faqItems: 'faq',
  servicesList: 'services',
  servicesContent: 'services',
  whatToExpect: 'whatToExpect',
};
const FIELD_LABEL: Record<string, string> = {
  faqItems: 'FAQ',
  servicesList: 'services',
  servicesContent: 'services',
  whatToExpect: 'what to expect',
};
const MAX_ITEMS = 12;

function getArray(field: string, current: Record<string, any>): any[] {
  if (field === 'servicesContent') return String(current.servicesContent || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const v = current[field];
  return Array.isArray(v) ? v.slice() : [];
}

function setPatch(field: string, arr: any[]): Record<string, any> {
  if (field === 'servicesContent') return { servicesContent: arr.join('\n') };
  return { [field]: arr };
}

function makeItem(field: string, raw: any): { ok: true; item: any } | { ok: false; error: string } {
  if (field === 'servicesContent') {
    const line = clean(typeof raw === 'string' ? raw : raw?.name ?? raw?.text ?? raw?.title, 200);
    if (!line) return { ok: false, error: 'Tell me the service to add.' };
    return { ok: true, item: line };
  }
  if (field === 'faqItems') {
    const q = clean(raw?.q ?? raw?.question, 200);
    const a = clean(raw?.a ?? raw?.answer, 1200);
    if (!q || !a) return { ok: false, error: 'A new FAQ needs both a question and an answer.' };
    return { ok: true, item: { q, a } };
  }
  if (field === 'servicesList') {
    const name = clean(raw?.name ?? raw?.title ?? (typeof raw === 'string' ? raw : ''), 120);
    const description = clean(raw?.description ?? raw?.desc, 400);
    if (!name) return { ok: false, error: 'A new service needs a name.' };
    return { ok: true, item: description ? { name, description } : { name } };
  }
  if (field === 'whatToExpect') {
    const title = clean(raw?.title ?? raw?.name ?? (typeof raw === 'string' ? raw : ''), 120);
    const description = clean(raw?.description ?? raw?.desc, 400);
    if (!title) return { ok: false, error: 'A new step needs a title.' };
    return { ok: true, item: description ? { title, description } : { title } };
  }
  return { ok: false, error: 'Unsupported list.' };
}

/**
 * Apply one add/remove/move to a repeatable list field. Never mutates `current`;
 * returns the patch to apply plus the section target to scroll to.
 */
export function applyListOp(current: Record<string, any>, input: ListOpInput): ListOpResult {
  const field = String(input?.field || '');
  if (field === 'testimonials') return { ok: false, error: 'Testimonials are patients’ own words — add or edit them in Reviews, not here.' };
  if (!(LIST_OP_FIELDS as readonly string[]).includes(field)) return { ok: false, error: `I can add, remove or reorder items in: ${LIST_OP_FIELDS.join(', ')}.` };
  const op = input?.op;
  const arr = getArray(field, current);
  const section = FIELD_SECTION[field];
  const label = FIELD_LABEL[field];

  if (op === 'add') {
    if (arr.length >= MAX_ITEMS) return { ok: false, error: `You already have ${MAX_ITEMS} ${label} items — remove one before adding another.` };
    const made = makeItem(field, input.item);
    if (!made.ok) return made;
    let at = arr.length;
    if (input.to === 'top') at = 0;
    else if (typeof input.to === 'number' && Number.isFinite(input.to)) at = Math.max(0, Math.min(arr.length, input.to));
    arr.splice(at, 0, made.item);
    return { ok: true, patch: setPatch(field, arr), targets: [`section:${section}`], label: `Added a ${label} item` };
  }

  if (op === 'remove') {
    const idx = Number(input.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= arr.length) return { ok: false, error: `There is no ${label} item ${Number.isInteger(idx) ? idx + 1 : ''} to remove.`.replace(/\s+/g, ' ').trim() };
    arr.splice(idx, 1);
    return { ok: true, patch: setPatch(field, arr), targets: [`section:${section}`], label: `Removed a ${label} item` };
  }

  if (op === 'move') {
    const from = Number(input.index);
    if (!Number.isInteger(from) || from < 0 || from >= arr.length) return { ok: false, error: `There is no ${label} item to move.` };
    let to: number;
    if (input.to === 'top') to = 0;
    else if (input.to === 'bottom') to = arr.length - 1;
    else to = Number(input.to);
    if (!Number.isInteger(to)) return { ok: false, error: 'Tell me where to move it — a position, top or bottom.' };
    to = Math.max(0, Math.min(arr.length - 1, to));
    if (to === from) return { ok: false, error: 'That item is already in that position.' };
    const [moved] = arr.splice(from, 1);
    arr.splice(to, 0, moved);
    return { ok: true, patch: setPatch(field, arr), targets: [`section:${section}`], label: `Reordered ${label}` };
  }

  return { ok: false, error: 'list.op needs op: add, remove or move.' };
}
