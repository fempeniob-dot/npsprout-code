/**
 * Ava actions — handlers. Thin adapters over existing app functions; no new
 * business rules live here. Each handler receives the validated params and the
 * session-derived actor (never a user id from the request) and returns a
 * StepOutcome the runner records in AvaRun and shows in the chat.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { LOCKED_FIELDS, type AgentAction } from '@/lib/website-agent-capabilities';
import { runWebsiteAgent } from '@/lib/website-agent-run';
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
// website.edit — drives the Site Agent pipeline server-side against the
// member's own WebsiteSettings row and persists the validated patch.
// ---------------------------------------------------------------------------
export async function websiteEdit(actor: AvaActor, params: { instruction: string }): Promise<StepOutcome> {
  const current = await prisma.websiteSettings.findUnique({ where: { userId: actor.userId } });
  if (!current) {
    return { status: 'failed', summary: "You don't have a website draft yet. Open My Website and I can help once it exists.", navigate: { path: '/website-builder', label: 'Open My Website' } };
  }
  const pages = await prisma.servicePage.findMany({ where: { websiteSettingsId: current.id }, select: { id: true, title: true }, take: 40 }).catch(() => [] as { id: string; title: string }[]);

  const r = await runWebsiteAgent({ message: params.instruction, current, servicePages: pages }, actor.userId, null);
  if (r.status >= 400) return { status: 'failed', summary: String(r.json?.error || 'The website assistant could not do that just now.') };

  const actions: AgentAction[] = Array.isArray(r.json?.actions) ? r.json.actions : [];
  if (r.json?.ask && !actions.length) {
    return { status: 'ask', summary: String(r.json.ask), options: Array.isArray(r.json.options) ? r.json.options.slice(0, 4).map(String) : [] };
  }

  const patch: Record<string, unknown> = {};
  const before: Record<string, unknown> = {};
  const notes: string[] = [];
  let navigate: StepOutcome['navigate'] = null;
  const row = current as unknown as Record<string, unknown>;

  for (const a of actions) {
    if (a.kind === 'patch') {
      for (const [k, v] of Object.entries(a.patch || {})) {
        if (LOCKED_FIELDS.includes(k) || !(k in row)) continue; // registry already forbids these; belt and braces
        patch[k] = v;
        if (!(k in before)) before[k] = row[k] ?? null;
      }
    } else if (a.kind === 'message') {
      if (a.text) notes.push(a.text);
    } else if (a.kind === 'navigate') {
      navigate = { path: '/website-builder', label: 'Open My Website' };
    } else if (a.kind === 'photo' || a.kind === 'publish' || a.kind === 'page' || a.kind === 'review' || a.kind === 'watchEmbed') {
      const what = a.kind === 'photo' ? 'AI photos' : a.kind === 'publish' ? 'publishing' : a.kind === 'page' ? 'service pages' : a.kind === 'review' ? 'the improvement review' : 'embedded calendars';
      notes.push(`I can't do ${what} from here yet — open My Website and the site assistant there will finish it.`);
      navigate = { path: '/website-builder', label: 'Open My Website' };
    }
  }

  const keys = Object.keys(patch);
  if (keys.length) {
    const data: Record<string, unknown> = {};
    for (const k of keys) data[k] = jsonSafe(k, patch[k]);
    await prisma.websiteSettings.update({ where: { userId: actor.userId }, data: data as Prisma.WebsiteSettingsUpdateInput });
  }

  const explain = [r.json?.summary, r.json?.explain].filter((s) => typeof s === 'string' && s.trim()).map((s: string) => s.trim());
  const warnings: string[] = Array.isArray(r.json?.warnings) ? r.json.warnings.filter((w: unknown) => typeof w === 'string') : [];
  const parts = [...notes, ...explain, ...warnings];
  let summary = parts.join(' ').trim();
  if (keys.length) {
    summary = `${summary ? `${summary} ` : ''}Saved to your website draft (${keys.join(', ')}). It is not published until you publish from My Website.`;
    if (!navigate) navigate = { path: '/website-builder', label: 'See it in My Website' };
  } else if (!summary) {
    summary = 'I did not find anything to change for that. Try naming the section or the exact text you want.';
  }
  return { status: keys.length || notes.length || explain.length ? 'done' : 'skipped', summary, navigate, before: keys.length ? before : null, target: { type: 'websiteSettings', id: current.id }, changed: keys };
}

/** Undo helper for website.edit: write the stored before-state back. */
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
