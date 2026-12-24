/**
 * Sprout actions — runner. Plans steps with the model (filtered by audience),
 * validates every step against the registry, runs tier-'none' steps right
 * away, parks any confirm-tier step as an AvaPendingAction, records an AvaRun
 * per request, and writes the Admin Hub audit row for admin actors.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { logAdminAction } from '@/lib/admin/audit';
import {
  AVA_CAPABILITY_BY_ID, AVA_CONFIRM_TTL_MS, AVA_MAX_STEPS, audienceAllows, toolListForPrompt,
  type AvaAudience, type AvaCapability,
} from './registry';
import {
  appNavigate, capabilitiesList, describeSettingsChange, settingsRead, settingsRestore, settingsUpdate, settingsValueError,
  websiteEdit, websiteRestore, type AvaActor, type StepOutcome,
} from './handlers';

import { cancelEmail, emailPlannerContext, prepareEmail, sendPreparedEmail, type EmailPrepareParams } from './email';
import { emailSendSchema } from './registry';

export type { AvaActor } from './handlers';

export interface AvaCard {
  kind: 'action' | 'confirm' | 'ask';
  tool: string;
  label: string;
  status: 'done' | 'failed' | 'skipped' | 'ask' | 'pending' | 'cancelled';
  summary: string;
  navigate?: { path: string; label: string } | null;
  options?: string[];
  pendingId?: string;
  tier?: string;
  /** Set on done cards whose change can be reverted with "undo". */
  undoable?: boolean;
}

export interface AvaActResult {
  /** False when the model decided this is a question, not a task (caller falls back to helper mode). */
  handled: boolean;
  reply: string;
  cards: AvaCard[];
  runId?: string;
}

type PlannedStep = { tool: string; params: Record<string, unknown>; why?: string };
type RecordedStep = { tool: string; params: Record<string, unknown>; status: string; summary: string; before?: Record<string, unknown> | null; undone?: boolean; pendingId?: string };

const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

// ---------------------------------------------------------------------------
// Actor
// ---------------------------------------------------------------------------

/** Audience comes from the database role + internal allowlist, never from the request. */
export async function resolveActor(userId: string): Promise<AvaActor | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, role: true } });
  if (!user?.email) return null;
  const audience: AvaAudience = user.role === 'admin' && isInternalEmail(user.email) ? 'admin' : 'member';
  return { userId: user.id, email: user.email, name: user.name ?? null, audience };
}

// ---------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------

function plannerPrompt(actor: AvaActor, pageUrl: string | null): string {
  return [
    'You are Sprout, the encouraging leader of the NP Sprout team (formerly called Ava in legacy support records), deciding how to carry out a signed-in user\'s request inside the app.',
    `The user is a ${actor.audience === 'admin' ? 'NP Sprout team admin (may also use Admin Hub tools)' : 'member (a nurse practitioner working only inside their own account)'}.`,
    pageUrl ? `They are currently on ${pageUrl}.` : '',
    '',
    'Tools you may use (ONLY these ids; never invent one):',
    toolListForPrompt(actor.audience),
    '',
    'Rules:',
    `- Return at most ${AVA_MAX_STEPS} steps, in order. Use the fewest steps that do the job.`,
    '- If the message is a question, a how-to, or small talk rather than a task to perform, return no steps and reply:"" so the helper can answer it.',
    '- For website changes pass the user\'s own wording (plus any text they quoted) as the instruction; do not pick fields yourself.',
    '- If something essential is missing (e.g. which setting, what the new text should be), return no steps and ask in reply with one short question.',
    '- Never claim a step is done; the app runs the steps and reports results. Keep reply to one friendly sentence (or empty).',
    '- Members can never touch other accounts or Admin Hub; do not propose it, say it is not something you can do for them.',
    '',
    'Answer with JSON only: {"reply": string, "steps": [{"tool": string, "params": object, "why": string}]}',
  ].filter((l) => l !== '').join('\n');
}

function parseJsonLoose(raw: string): { reply?: unknown; steps?: unknown } | null {
  const t = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { /* fallthrough */ }
  const a = t.indexOf('{'); const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; } }
  return null;
}

async function callPlanner(system: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<string> {
  if (!process.env.ABACUSAI_API_KEY) throw new Error('AI is not configured');
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
    body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1200, temperature: 0.1, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, ...history] }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty AI reply');
  return text;
}

/** Deterministic short-cuts so the common asks never depend on the model. */
function shortcut(message: string): PlannedStep[] | null {
  const t = message.trim().toLowerCase().replace(/[?!.]+$/, '');
  if (/^(what can you do( for me)?|what are you able to do|help me|capabilities)$/.test(t)) return [{ tool: 'capabilities.list', params: {} }];
  if (/^(undo|undo that|undo it|undo last|undo my last change|revert|revert that|go back)$/.test(t)) return [{ tool: 'undo.last', params: {} }];
  return null;
}

export async function planSteps(
  actor: AvaActor,
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  pageUrl: string | null,
  planner: typeof callPlanner = callPlanner,
): Promise<{ reply: string; steps: PlannedStep[] }> {
  const quick = shortcut(message);
  if (quick) return { reply: '', steps: quick };
  let raw: string;
  try {
    raw = await planner(`${plannerPrompt(actor, pageUrl)}\n${await emailPlannerContext(actor.userId)}`, [...history.slice(-6), { role: 'user', content: message }]);
  } catch {
    return { reply: 'I could not reach my planner just now — please try again in a moment.', steps: [] };
  }
  const parsed = parseJsonLoose(raw);
  if (!parsed) return { reply: '', steps: [] };
  const steps: PlannedStep[] = Array.isArray(parsed.steps)
    ? parsed.steps
        .filter((s: unknown): s is PlannedStep => !!s && typeof s === 'object' && typeof (s as PlannedStep).tool === 'string')
        .slice(0, AVA_MAX_STEPS)
        .map((s) => ({ tool: s.tool.trim(), params: s.params && typeof s.params === 'object' ? (s.params as Record<string, unknown>) : {}, why: typeof s.why === 'string' ? s.why : undefined }))
    : [];
  return { reply: typeof parsed.reply === 'string' ? parsed.reply.trim().slice(0, 400) : '', steps };
}

// ---------------------------------------------------------------------------
// Validation + execution
// ---------------------------------------------------------------------------

/** Audience + schema gate. Returns the capability and clean params, or a failed outcome. */
export function validateStep(actor: AvaActor, step: PlannedStep): { cap: AvaCapability; params: Record<string, unknown> } | { error: string } {
  const cap = AVA_CAPABILITY_BY_ID[step.tool];
  if (!cap) return { error: `I don't have a tool called ${step.tool}.` };
  if (!audienceAllows(cap, actor.audience)) return { error: `${cap.label} is an Admin Hub task — not something I can do from a member account.` };
  const parsed = cap.params.safeParse(step.params ?? {});
  if (!parsed.success) return { error: `I could not work out the details for "${cap.label.toLowerCase()}" — ${parsed.error.issues[0]?.message || 'missing information'}.` };
  if (cap.id === 'settings.update') {
    const p = parsed.data as { key: string; value: unknown };
    const err = settingsValueError(p.key, p.value);
    if (err) return { error: err };
  }
  return { cap, params: parsed.data as Record<string, unknown> };
}

async function runTool(actor: AvaActor, cap: AvaCapability, params: Record<string, unknown>, pendingId?: string): Promise<StepOutcome> {
  switch (cap.id) {
    case 'email.cancel': return cancelEmail(actor);
    case 'email.prepare': return prepareEmail(actor, params as EmailPrepareParams);
    case 'email.send': return pendingId ? sendPreparedEmail(actor, emailSendSchema.parse(params), pendingId) : { status: 'failed', summary: 'Prepare and confirm an email preview first.' };
    case 'website.edit': return websiteEdit(actor, params as { instruction: string });
    case 'app.navigate': return appNavigate(actor, params as { path: string; label?: string });
    case 'settings.read': return settingsRead(actor, params as { key?: string; category?: string });
    case 'settings.update': return settingsUpdate(actor, params as { key: string; value: unknown });
    case 'capabilities.list': return capabilitiesList(actor);
    case 'undo.last': return undoLast(actor);
    default: return { status: 'failed', summary: `${cap.label} is not wired up yet.` };
  }
}

function confirmSummary(cap: AvaCapability, params: Record<string, unknown>): string {
  if (cap.id === 'settings.update') return describeSettingsChange(String(params.key), params.value);
  return `${cap.label}: ${JSON.stringify(params)}`;
}

async function audit(actor: AvaActor, cap: AvaCapability, params: Record<string, unknown>, out: StepOutcome, runId: string | null) {
  const NO_AUDIT = new Set(['capabilities.list', 'settings.read', 'app.navigate', 'undo.last']);
  if (actor.audience !== 'admin' || out.status !== 'done' || NO_AUDIT.has(cap.id)) return;
  await logAdminAction({ id: actor.userId, email: actor.email, name: actor.name }, {
    action: `ava.${cap.id}`,
    targetType: out.target?.type || cap.group.toLowerCase(),
    targetId: out.target?.id ?? null,
    summary: out.summary.slice(0, 300),
    meta: { params, runId, changed: out.changed || [] },
  });
}

async function recordRun(actor: AvaActor, request: string, reply: string, steps: RecordedStep[], pageUrl: string | null): Promise<string> {
  const statuses = steps.map((s) => s.status);
  const status = steps.some((s) => s.status === 'pending') ? 'pending'
    : statuses.every((s) => s === 'done') ? 'done'
    : statuses.some((s) => s === 'done') ? 'partial' : 'failed';
  const row = await prisma.avaRun.create({
    data: { userId: actor.userId, audience: actor.audience, request: request.slice(0, 1000), reply: reply.slice(0, 1000), steps: steps as unknown as Prisma.InputJsonValue, status, pageUrl },
    select: { id: true },
  });
  return row.id;
}

function cardFor(cap: AvaCapability, out: StepOutcome): AvaCard {
  return {
    kind: out.status === 'pending' ? 'confirm' : out.status === 'ask' ? 'ask' : 'action',
    pendingId: out.pendingId, tier: out.tier,
    tool: cap.id, label: cap.label, status: out.status, summary: out.summary,
    navigate: out.navigate ?? null, options: out.options,
    undoable: out.status === 'done' && !!cap.undoable && !!out.before,
  };
}

/**
 * Main entry: plan + run. Stops at the first confirm-tier step (it becomes a
 * pending action); later steps are reported as waiting on that confirmation.
 */
export async function act(
  actor: AvaActor,
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  pageUrl: string | null,
  planner?: typeof callPlanner,
): Promise<AvaActResult> {
  const plan = await planSteps(actor, message, history, pageUrl, planner);
  if (!plan.steps.length) {
    return { handled: !!plan.reply, reply: plan.reply, cards: [] };
  }

  const cards: AvaCard[] = [];
  const recorded: RecordedStep[] = [];
  let blocked = false;

  for (const step of plan.steps) {
    if (blocked) {
      recorded.push({ tool: step.tool, params: step.params, status: 'skipped', summary: 'Waiting for your confirmation above.' });
      cards.push({ kind: 'action', tool: step.tool, label: AVA_CAPABILITY_BY_ID[step.tool]?.label || step.tool, status: 'skipped', summary: 'I will do this after you confirm the step above — ask me again once it is done.' });
      continue;
    }
    const v = validateStep(actor, step);
    if ('error' in v) {
      recorded.push({ tool: step.tool, params: step.params, status: 'failed', summary: v.error });
      cards.push({ kind: 'action', tool: step.tool, label: AVA_CAPABILITY_BY_ID[step.tool]?.label || step.tool, status: 'failed', summary: v.error });
      continue;
    }
    const { cap, params } = v;
    if (cap.internal) {
      recorded.push({ tool: cap.id, params: {}, status: 'failed', summary: 'Prepare and confirm an email preview first.' });
      cards.push({ kind: 'action', tool: cap.id, label: cap.label, status: 'failed', summary: 'Prepare and confirm an email preview first.' });
      continue;
    }
    if (cap.tier !== 'none') {
      const summary = confirmSummary(cap, params);
      const pending = await prisma.avaPendingAction.create({
        data: { userId: actor.userId, audience: actor.audience, tool: cap.id, params: params as Prisma.InputJsonValue, summary, tier: cap.tier, request: message.slice(0, 1000), pageUrl, expiresAt: new Date(Date.now() + AVA_CONFIRM_TTL_MS) },
        select: { id: true },
      });
      recorded.push({ tool: cap.id, params, status: 'pending', summary, pendingId: pending.id });
      cards.push({ kind: 'confirm', tool: cap.id, label: cap.label, status: 'pending', summary, pendingId: pending.id, tier: cap.tier });
      blocked = true;
      continue;
    }
    let out: StepOutcome;
    try { out = await runTool(actor, cap, params); } catch (e) { out = { status: 'failed', summary: e instanceof Error && e.message ? `That did not work: ${e.message}` : 'That did not work just now.' }; }
    recorded.push({ tool: cap.id, params, status: out.status, summary: out.summary, before: out.before ?? null, pendingId: out.pendingId });
    cards.push(cardFor(cap, out));
    if (out.status === 'ask' || out.status === 'pending') blocked = true;
  }

  const runId = await recordRun(actor, message, plan.reply, recorded, pageUrl);
  for (let i = 0; i < plan.steps.length; i++) {
    const r = recorded[i]; const cap = AVA_CAPABILITY_BY_ID[r.tool];
    if (cap && r.status === 'done') await audit(actor, cap, r.params, { status: 'done', summary: r.summary, before: r.before, changed: [] }, runId);
  }
  return { handled: true, reply: plan.reply, cards, runId };
}

// ---------------------------------------------------------------------------
// Confirm / cancel
// ---------------------------------------------------------------------------

export async function confirmPending(actor: AvaActor, pendingId: string, approve: boolean): Promise<AvaActResult> {
  const p = await prisma.avaPendingAction.findUnique({ where: { id: pendingId } });
  if (!p || p.userId !== actor.userId) return { handled: true, reply: '', cards: [{ kind: 'action', tool: 'confirm', label: 'Confirmation', status: 'failed', summary: 'I could not find that pending step.' }] };
  const cap = AVA_CAPABILITY_BY_ID[p.tool];
  if (p.consumedAt) return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap?.label || p.tool, status: 'skipped', summary: 'That step was already handled.' }] };
  if (p.expiresAt.getTime() < Date.now()) {
    await prisma.avaPendingAction.update({ where: { id: p.id }, data: { consumedAt: new Date() } });
    return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap?.label || p.tool, status: 'cancelled', summary: 'That confirmation expired — ask me again and I will set it up fresh.' }] };
  }
  // Atomic claim prevents double-clicks and concurrent confirmations from sending twice.
  const claimed = await prisma.avaPendingAction.updateMany({ where: { id: p.id, userId: actor.userId, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
  if (!claimed.count) return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap?.label || p.tool, status: 'skipped', summary: 'That step was already handled or expired.' }] };
  if (!approve) {
    return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap?.label || p.tool, status: 'cancelled', summary: 'Cancelled — nothing was changed.' }] };
  }
  if (cap?.tier === 'none') return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap.label, status: 'failed', summary: 'This task needs a complete preview before it can be confirmed.' }] };
  // Re-check audience + params at confirm time (role may have changed since).
  const v = cap ? validateStep(actor, { tool: p.tool, params: (p.params as Record<string, unknown>) || {} }) : { error: `I no longer have a tool called ${p.tool}.` };
  if ('error' in v) return { handled: true, reply: '', cards: [{ kind: 'action', tool: p.tool, label: cap?.label || p.tool, status: 'failed', summary: v.error }] };
  let out: StepOutcome;
  try { out = await runTool(actor, v.cap, v.params, p.id); } catch (e) { out = { status: 'failed', summary: e instanceof Error && e.message ? `That did not work: ${e.message}` : 'That did not work just now.' }; }
  const runId = await recordRun(actor, `[confirmed] ${p.request || p.summary}`, '', [{ tool: v.cap.id, params: v.params, status: out.status, summary: out.summary, before: out.before ?? null }], p.pageUrl);
  await audit(actor, v.cap, v.params, out, runId);
  return { handled: true, reply: '', cards: [cardFor(v.cap, out)], runId };
}

// ---------------------------------------------------------------------------
// Undo
// ---------------------------------------------------------------------------

export async function undoLast(actor: AvaActor): Promise<StepOutcome> {
  const runs = await prisma.avaRun.findMany({ where: { userId: actor.userId }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, steps: true } });
  for (const run of runs) {
    const steps = (Array.isArray(run.steps) ? run.steps : []) as unknown as RecordedStep[];
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = steps[i];
      if (s.status !== 'done' || !s.before || s.undone) continue;
      const cap = AVA_CAPABILITY_BY_ID[s.tool];
      if (!cap?.undoable) continue;
      if (!audienceAllows(cap, actor.audience)) continue;
      let summary: string;
      if (s.tool === 'website.edit') {
        const keys = await websiteRestore(actor, s.before);
        summary = keys.length ? `Put your website draft back the way it was (${keys.join(', ')}).` : 'Nothing to restore.';
      } else if (s.tool === 'settings.update') {
        const b = s.before as { key: string; value: unknown };
        await settingsRestore(b);
        summary = `Restored ${b.key} to ${JSON.stringify(b.value)}.`;
      } else continue;
      steps[i] = { ...s, undone: true };
      await prisma.avaRun.update({ where: { id: run.id }, data: { steps: steps as unknown as Prisma.InputJsonValue } });
      if (actor.audience === 'admin') {
        await logAdminAction({ id: actor.userId, email: actor.email, name: actor.name }, { action: 'ava.undo', targetType: s.tool, targetId: run.id, summary, meta: { runId: run.id, step: i } });
      }
      return { status: 'done', summary, navigate: s.tool === 'website.edit' ? { path: '/website-builder', label: 'See it in My Website' } : null, target: { type: s.tool, id: run.id } };
    }
  }
  return { status: 'skipped', summary: 'There is nothing of mine to undo yet.' };
}
