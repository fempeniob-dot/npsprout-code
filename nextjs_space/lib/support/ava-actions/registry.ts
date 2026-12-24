/**
 * Sprout actions — capability registry (client- and server-safe; no DB imports).
 *
 * Every task Sprout can perform is declared here with its audience, confirm tier
 * and a zod schema for its params. The runner (./runner.ts) filters this list
 * by the caller's audience BEFORE the model sees it, validates every proposed
 * step against the schema, and refuses any step whose audience the session
 * does not have — so a member's Sprout can never reach an admin capability.
 *
 * Tiers: 'none' runs immediately (reads, reversible draft edits); 'cost',
 * 'send' and 'irreversible' always produce a Confirm / Cancel card first.
 */
import { z } from 'zod';

export type AvaAudience = 'member' | 'admin';
export type AvaTier = 'none' | 'cost' | 'send' | 'irreversible';
export type AvaGroup = 'Website' | 'Email' | 'Navigate' | 'Settings' | 'Help';

/** Internal send payload: built from a server-owned preview, never from the planner. */
export const emailSendSchema = z.object({
  contactId: z.string().min(1).max(100), recipientEmail: z.string().email(),
  subject: z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/), body: z.string().trim().min(1).max(6000),
  previewText: z.string().min(1).max(20000), identitySnapshot: z.string().min(1).max(20000),
  senderAddress: z.string().email(), sandbox: z.boolean(), baseUrl: z.string().url(),
}).strict();

export interface AvaCapability {
  id: string;
  group: AvaGroup;
  audience: AvaAudience;
  tier: AvaTier;
  label: string;
  /** What it does + when to use it (goes into the model's tool list). */
  description: string;
  /** Compact parameter hint shown to the model. */
  paramsHint: string;
  params: z.ZodTypeAny;
  example: string;
  /** The step stores a before-state and can be reverted with undo.last. */
  undoable?: boolean;
  internal?: boolean;
}

/** Platform settings keys Sprout may change (read access covers every key). */
export const SETTINGS_WRITE_ALLOWLIST: Record<string, { label: string; schema: z.ZodTypeAny; hint: string }> = {
  reengagement_enabled: { label: 'Re-engagement emails', schema: z.boolean(), hint: 'true|false' },
  reengagement_day_triggers: { label: 'Re-engagement day triggers', schema: z.array(z.number().int().min(1).max(365)).min(1).max(12), hint: '[3,7,14,30,60]' },
  market_scan_enabled: { label: 'Weekly market scan', schema: z.boolean(), hint: 'true|false' },
  market_scan_radius_miles: { label: 'Market scan radius (miles)', schema: z.number().int().min(1).max(200), hint: '1-200' },
};

/** In-app paths Sprout may take a member to (prefix match). Admins add /admin. */
export const MEMBER_PATHS = ['/dashboard', '/website-builder', '/referral-network', '/referrals', '/practice-info', '/listings', '/directory-listings', '/academy', '/settings', '/analytics', '/inbox', '/reviews', '/visibility-check', '/practice', '/support', '/tools', '/resources'];
export const ADMIN_PATHS = ['/admin'];

const instruction = z.string().trim().min(2).max(600);

export const AVA_CAPABILITIES: AvaCapability[] = [
  {
    id: 'email.prepare', group: 'Email', audience: 'member', tier: 'none',
    label: 'Prepare an outreach email',
    description: 'Find a saved referral contact, draft an email using saved practice facts, or revise the current email. Automatically presents an exact preview and asks for send confirmation. Use for email/send requests, recipient choices, and follow-ups such as make it shorter or continue. One recipient at a time; no bulk emails or scheduling. If recipient is missing, omit it and the handler asks. For a new recipient pass recipient; for a revision omit recipient/contactId to keep the current recipient. Use contactId only if supplied by an earlier saved-contact choice. Never send directly.',
    paramsHint: '{"recipient"?: "name or email", "contactId"?: string, "instruction": "user request verbatim"}',
    params: z.object({ recipient: z.string().trim().min(1).max(200).optional(), contactId: z.string().min(1).max(100).optional(), instruction: z.string().trim().min(1).max(1000) }).strict(),
    example: 'Email Dr. Smith introducing my practice',
  },
  {
    id: 'email.cancel', group: 'Email', audience: 'member', tier: 'none', label: 'Cancel email draft',
    description: 'Cancel the current unfinished email task and invalidate its send confirmation.', paramsHint: '{}', params: z.object({}).strict(), example: 'Cancel the email',
  },
  {
    id: 'email.send', group: 'Email', audience: 'member', tier: 'send', internal: true,
    label: 'Send outreach email', description: 'Internal: execute only an existing confirmed server-owned email preview.', paramsHint: '{}', params: emailSendSchema, example: 'Confirm the email preview',
  },
  {
    id: 'website.edit', group: 'Website', audience: 'member', tier: 'none', undoable: true,
    label: 'Edit my website',
    description: 'Change the member\'s own practice website draft by plain-language instruction: headline, subtitle, About/Services text, FAQ, tone, show/hide/reorder sections, section layouts, brand colour, fonts, section backgrounds, booking link, contact details, SEO title/description, or run a pre-publish audit ("check my page") or a draft-vs-published summary. Pass the member\'s wording as the instruction — the website assistant plans the exact fields. Publishing, AI photos and new pages are NOT done here (take them to the builder instead).',
    paramsHint: '{"instruction": string}',
    params: z.object({ instruction }),
    example: 'Change my headline to "Calm, evidence-based psychiatric care"',
  },
  {
    id: 'app.navigate', group: 'Navigate', audience: 'member', tier: 'none',
    label: 'Open a page in the app',
    description: 'Take the user to a page inside the app. Members: dashboard, website builder, referral network, listings, academy, settings, analytics, inbox, reviews. Admins may also open Admin Hub pages (/admin/...).',
    paramsHint: '{"path": "/website-builder" | "/admin/lead-generation" | ..., "label"?: string}',
    params: z.object({ path: z.string().regex(/^\/[a-zA-Z0-9\-_/?=&.]*$/).max(200), label: z.string().max(40).optional() }),
    example: 'Open my website builder',
  },
  {
    id: 'settings.read', group: 'Settings', audience: 'admin', tier: 'none',
    label: 'Read platform settings',
    description: 'Read platform settings from Admin Hub → Settings: one key, one category, or all.',
    paramsHint: '{"key"?: string, "category"?: string}',
    params: z.object({ key: z.string().max(80).optional(), category: z.string().max(80).optional() }),
    example: 'What is the market scan radius?',
  },
  {
    id: 'settings.update', group: 'Settings', audience: 'admin', tier: 'irreversible', undoable: true,
    label: 'Change a platform setting',
    description: `Change one allow-listed platform setting (asks for confirmation, shows old → new). Allowed keys: ${Object.entries(SETTINGS_WRITE_ALLOWLIST).map(([k, v]) => `${k} (${v.hint})`).join(', ')}. Any other key is read-only.`,
    paramsHint: '{"key": string, "value": boolean | number | number[]}',
    params: z.object({ key: z.enum(Object.keys(SETTINGS_WRITE_ALLOWLIST) as [string, ...string[]]), value: z.unknown() }),
    example: 'Turn off re-engagement emails',
  },
  {
    id: 'undo.last', group: 'Help', audience: 'member', tier: 'none',
    label: 'Undo my last change',
    description: 'Revert the most recent reversible change Sprout made for this account (website edit or setting change).',
    paramsHint: '{}',
    params: z.object({}).passthrough(),
    example: 'Undo that',
  },
  {
    id: 'capabilities.list', group: 'Help', audience: 'member', tier: 'none',
    label: 'What can you do',
    description: 'List the tasks Sprout can perform for this user.',
    paramsHint: '{}',
    params: z.object({}).passthrough(),
    example: 'What can you do for me?',
  },
];

export const AVA_CAPABILITY_BY_ID: Record<string, AvaCapability> = Object.fromEntries(AVA_CAPABILITIES.map((c) => [c.id, c]));
export const AVA_MAX_STEPS = 4;
export const AVA_CONFIRM_TTL_MS = 15 * 60_000;

export function capabilitiesFor(audience: AvaAudience): AvaCapability[] {
  return AVA_CAPABILITIES.filter((c) => !c.internal && (c.audience === 'member' || audience === 'admin'));
}

/** True when the session audience may run this capability. */
export function audienceAllows(cap: AvaCapability, audience: AvaAudience): boolean {
  return cap.audience === 'member' || audience === 'admin';
}

export function toolListForPrompt(audience: AvaAudience): string {
  return capabilitiesFor(audience)
    .map((c) => `- ${c.id} [${c.tier === 'none' ? 'runs immediately' : `asks for confirmation: ${c.tier}`}] — ${c.description} Params: ${c.paramsHint} Example: "${c.example}"`)
    .join('\n');
}

export function describeCapabilities(audience: AvaAudience): string {
  const groups = new Map<AvaGroup, AvaCapability[]>();
  for (const c of capabilitiesFor(audience)) groups.set(c.group, [...(groups.get(c.group) || []), c]);
  const lines: string[] = ['Here is what I can do for you right now:'];
  for (const [g, caps] of groups) lines.push(`${g}: ${caps.map((c) => `${c.label.toLowerCase()} ("${c.example}")`).join('; ')}.`);
  lines.push('Anything that costs money, sends something, or cannot be undone always asks you to confirm first.');
  return lines.join('\n');
}

/** Path allowlist for app.navigate. */
export function navigationAllowed(path: string, audience: AvaAudience): boolean {
  const clean = path.split('?')[0];
  const allowed = audience === 'admin' ? [...MEMBER_PATHS, ...ADMIN_PATHS] : MEMBER_PATHS;
  return allowed.some((p) => clean === p || clean.startsWith(`${p}/`));
}

/** Quick first-pass: does this message look like a task rather than a question? (client + server) */
export function looksLikeTask(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return false;
  if (/\b(email|e-mail)\b/.test(t) && /\b(send|write|draft|email|revise|cancel)\b/.test(t)) return true;
  if (/^(what can you do|what are you able|undo|revert|go back)/.test(t)) return true;
  return /^(please\s+)?(can you\s+|could you\s+|would you\s+)?(email|send|reply|continue|use saved contact|change|set|make|update|edit|rewrite|hide|show|move|reorder|open|go to|take me|turn|switch|use|add|remove|enable|disable|rename|list|read|check|audit|publish|unpublish|put|swap|apply|pick|choose|find|look up|lookup|search|run|start|generate|write|draft|undo|revert|fix|shorten|lengthen|replace|tell me the|show me the|navigate|bring me)\b/.test(t);
}
