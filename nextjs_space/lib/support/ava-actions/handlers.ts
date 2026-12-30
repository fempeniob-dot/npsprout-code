/**
 * Ava actions — handlers. Thin adapters over existing app functions; no new
 * business rules live here. Each handler receives the validated params and the
 * session-derived actor (never a user id from the request) and returns a
 * StepOutcome the runner records in AvaRun and shows in the chat.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { LOCKED_FIELDS } from '@/lib/website-agent-capabilities';
import { SETTINGS_WRITE_ALLOWLIST, navigationAllowed, describeCapabilities, type AvaAudience } from './registry';

export interface AvaActor {
  userId: string;
  email: string;
  name: string | null;
  audience: AvaAudience;
}

export interface StepOutcome {
  status: 'done' | 'failed' | 'skipped' | 'ask' | 'pending';
  pendingId?: string;
  tier?: string;
  /** One or two plain sentences for the chat. */
  summary: string;
  /** Optional in-app link shown under the card. */
  navigate?: { path: string; label: string } | null;
  /** Clarifying-question choices (status 'ask'). */
  options?: string[];
  /** Before-state for undo.last (only for undoable capabilities). */
  before?: Record<string, unknown> | null;
  /** Target for the audit row. */
  target?: { type: string; id?: string | null };
  /** Fields changed (for the audit meta and the glow). */
  changed?: string[];
}

const WEBSITE_JSON_FIELDS = new Set(['servicesList', 'whatToExpect', 'processSteps', 'faqItems', 'sectionVariants', 'videoBlocks', 'sectionStyles', 'imageMeta', 'brandStyle']);

function jsonSafe(key: string, value: unknown): unknown {
  if (value === null && WEBSITE_JSON_FIELDS.has(key)) return Prisma.JsonNull;
  return value;
}

// ---------------------------------------------------------------------------
// website.edit: Webster does all website work. This only opens Webster with
// the member's own words filled in. Nothing is changed and nothing is sent
// until the member presses Send there.
// ---------------------------------------------------------------------------
export function websiteEdit(params: { instruction: string }): StepOutcome {
  return {
    status: 'done',
    summary: 'Webster, your website agent, can do this with you. Your words are ready in the chat. Nothing has been changed yet.',
    navigate: { path: `/my-website?ask=${encodeURIComponent(params.instruction)}`, label: 'Open Webster' },
  };
}

/** Undo for website changes saved before Webster took over website work. */
export async function websiteRestore(actor: AvaActor, before: Record<string, unknown>): Promise<string[]> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(before)) if (!LOCKED_FIELDS.includes(k)) data[k] = jsonSafe(k, v);
  const keys = Object.keys(data);
  if (keys.length) await prisma.websiteSettings.update({ where: { userId: actor.userId }, data: data as Prisma.WebsiteSettingsUpdateInput });
  return keys;
}

// ---------------------------------------------------------------------------
// app.navigate
// ---------------------------------------------------------------------------
export function appNavigate(actor: AvaActor, params: { path: string; label?: string }): StepOutcome {
  if (!navigationAllowed(params.path, actor.audience)) {
    return { status: 'failed', summary: actor.audience === 'admin' ? `I can't open ${params.path} — it is not a page I know.` : `I can only open pages inside your own account, and ${params.path} is not one of them.` };
  }
  const label = (params.label || 'Open it').slice(0, 40);
  return { status: 'done', summary: `Opening ${params.path}.`, navigate: { path: params.path, label }, target: { type: 'path', id: params.path } };
}

// ---------------------------------------------------------------------------
// settings.read / settings.update (admin only; the runner enforces audience)
// ---------------------------------------------------------------------------
export async function settingsRead(_actor: AvaActor, params: { key?: string; category?: string }): Promise<StepOutcome> {
  const where = params.key ? { key: params.key } : params.category ? { category: params.category } : {};
  const rows = await prisma.adminConfig.findMany({ where, orderBy: [{ category: 'asc' }, { key: 'asc' }], take: 60, select: { key: true, value: true, category: true, label: true } });
  if (!rows.length) return { status: 'done', summary: params.key ? `There is no setting called ${params.key}.` : 'No settings matched.' };
  const lines = rows.map((r) => `${r.label || r.key} (${r.key}) = ${JSON.stringify(r.value)}${SETTINGS_WRITE_ALLOWLIST[r.key] ? '' : ' — read-only for me'}`);
  return { status: 'done', summary: lines.join('\n'), target: { type: 'adminConfig', id: params.key || params.category || 'all' } };
}

export function describeSettingsChange(key: string, value: unknown): string {
  const def = SETTINGS_WRITE_ALLOWLIST[key];
  return `Change ${def?.label || key} to ${JSON.stringify(value)}`;
}

/** Validates the value for an allow-listed key. Returns an error message or null. */
export function settingsValueError(key: string, value: unknown): string | null {
  const def = SETTINGS_WRITE_ALLOWLIST[key];
  if (!def) return `${key} is not a setting I may change.`;
  const parsed = def.schema.safeParse(value);
  return parsed.success ? null : `${def.label} must be ${def.hint}.`;
}

export async function settingsUpdate(_actor: AvaActor, params: { key: string; value: unknown }): Promise<StepOutcome> {
  const err = settingsValueError(params.key, params.value);
  if (err) return { status: 'failed', summary: err };
  const def = SETTINGS_WRITE_ALLOWLIST[params.key];
  const existing = await prisma.adminConfig.findUnique({ where: { key: params.key }, select: { value: true } });
  const before = existing ? existing.value : null;
  await prisma.adminConfig.upsert({
    where: { key: params.key },
    update: { value: params.value as Prisma.InputJsonValue },
    create: { key: params.key, value: params.value as Prisma.InputJsonValue, category: params.key.startsWith('market_scan') ? 'market_scan' : 'reengagement', label: def.label },
  });
  return { status: 'done', summary: `${def.label}: ${JSON.stringify(before)} → ${JSON.stringify(params.value)}.`, before: { key: params.key, value: before }, target: { type: 'adminConfig', id: params.key }, changed: [params.key] };
}

export async function settingsRestore(before: { key: string; value: unknown }): Promise<void> {
  if (before.value === null || before.value === undefined) {
    await prisma.adminConfig.deleteMany({ where: { key: before.key } });
    return;
  }
  await prisma.adminConfig.update({ where: { key: before.key }, data: { value: before.value as Prisma.InputJsonValue } });
}

// ---------------------------------------------------------------------------
// capabilities.list
// ---------------------------------------------------------------------------
export function capabilitiesList(actor: AvaActor): StepOutcome {
  return { status: 'done', summary: describeCapabilities(actor.audience) };
}
