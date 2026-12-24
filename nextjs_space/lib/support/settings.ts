import { prisma } from '@/lib/db';

/** Chat Support settings stored in AdminConfig (key/value). */
export interface OfficeHours {
  tz: string;
  days: number[]; // 0 = Sunday … 6 = Saturday
  start: string; // 'HH:MM'
  end: string; // 'HH:MM'
}

export interface SupportSettings {
  officeHours: OfficeHours;
  awayMessage: string;
  slaMinutes: number;
  snippets: string[];
  avaIntro: string;
  /** Hand new chats to a support rep automatically (online + fewest active chats first). */
  autoAssign: boolean;
}

export const SUPPORT_KEYS = {
  officeHours: 'support_office_hours',
  awayMessage: 'support_away_message',
  slaMinutes: 'support_sla_minutes',
  snippets: 'support_snippets',
  avaIntro: 'support_ava_intro',
  autoAssign: 'support_auto_assign',
} as const;

export const DEFAULT_SUPPORT_SETTINGS: SupportSettings = {
  officeHours: { tz: 'Asia/Manila', days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' },
  awayMessage: "We're away right now. Send your message and we'll reply by email within one business day.",
  slaMinutes: 15,
  snippets: [
    "Thanks for reaching out — I'm looking into this now and will be right back.",
    'Could you tell me which page you were on and what you clicked just before this happened?',
    "I've fixed that on our side. Please refresh the page and let me know if it looks right now.",
    'That feature is included on the Starter and Pro plans. You can change your plan under Settings → Plan.',
    "Glad that's sorted! I'll close this chat now — just tap Talk to a human any time you need us again.",
  ],
  avaIntro: 'Ask me how anything in NP Collaborator works, or tap Talk to a human and a teammate will jump in.',
  autoAssign: true,
};

function asString(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v : fallback;
}

export async function getSupportSettings(): Promise<SupportSettings> {
  const rows = await prisma.adminConfig.findMany({ where: { key: { in: Object.values(SUPPORT_KEYS) } }, select: { key: true, value: true } });
  const map = new Map(rows.map((r) => [r.key, r.value as unknown]));
  const oh = map.get(SUPPORT_KEYS.officeHours) as Partial<OfficeHours> | undefined;
  const snippets = map.get(SUPPORT_KEYS.snippets);
  const sla = map.get(SUPPORT_KEYS.slaMinutes);
  return {
    officeHours: {
      tz: asString(oh?.tz, DEFAULT_SUPPORT_SETTINGS.officeHours.tz),
      days: Array.isArray(oh?.days) ? oh!.days.filter((d) => typeof d === 'number') : DEFAULT_SUPPORT_SETTINGS.officeHours.days,
      start: asString(oh?.start, DEFAULT_SUPPORT_SETTINGS.officeHours.start),
      end: asString(oh?.end, DEFAULT_SUPPORT_SETTINGS.officeHours.end),
    },
    awayMessage: asString(map.get(SUPPORT_KEYS.awayMessage), DEFAULT_SUPPORT_SETTINGS.awayMessage),
    slaMinutes: typeof sla === 'number' && sla > 0 ? sla : DEFAULT_SUPPORT_SETTINGS.slaMinutes,
    snippets: Array.isArray(snippets) ? snippets.filter((s) => typeof s === 'string' && s.trim()).slice(0, 10) : DEFAULT_SUPPORT_SETTINGS.snippets,
    avaIntro: asString(map.get(SUPPORT_KEYS.avaIntro), DEFAULT_SUPPORT_SETTINGS.avaIntro),
    autoAssign: typeof map.get(SUPPORT_KEYS.autoAssign) === 'boolean' ? (map.get(SUPPORT_KEYS.autoAssign) as boolean) : DEFAULT_SUPPORT_SETTINGS.autoAssign,
  };
}

export async function saveSupportSettings(patch: Partial<SupportSettings>): Promise<void> {
  const entries: Array<[string, unknown, string]> = [];
  if (patch.officeHours) entries.push([SUPPORT_KEYS.officeHours, patch.officeHours, 'Support office hours']);
  if (typeof patch.awayMessage === 'string') entries.push([SUPPORT_KEYS.awayMessage, patch.awayMessage.trim().slice(0, 400), 'Support away message']);
  if (typeof patch.slaMinutes === 'number') entries.push([SUPPORT_KEYS.slaMinutes, Math.max(1, Math.min(1440, Math.round(patch.slaMinutes))), 'Support SLA (minutes)']);
  if (patch.snippets) entries.push([SUPPORT_KEYS.snippets, patch.snippets.map((s) => s.trim().slice(0, 500)).filter(Boolean).slice(0, 10), 'Support quick replies']);
  if (typeof patch.avaIntro === 'string') entries.push([SUPPORT_KEYS.avaIntro, patch.avaIntro.trim().slice(0, 300), 'Ava helper intro']);
  if (typeof patch.autoAssign === 'boolean') entries.push([SUPPORT_KEYS.autoAssign, patch.autoAssign, 'Support auto-assign new chats']);
  for (const [key, value, label] of entries) {
    await prisma.adminConfig.upsert({
      where: { key },
      create: { key, value: value as never, category: 'support', label },
      update: { value: value as never },
    });
  }
}

/** True when now falls inside the configured office hours. */
export function isWithinOfficeHours(oh: OfficeHours, now = new Date()): boolean {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: oh.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const dayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
    if (dayIndex < 0 || !oh.days.includes(dayIndex)) return false;
    const cur = hour * 60 + minute;
    const [sh, sm] = oh.start.split(':').map(Number);
    const [eh, em] = oh.end.split(':').map(Number);
    return cur >= sh * 60 + sm && cur < eh * 60 + em;
  } catch {
    return true;
  }
}

export function officeHoursLabel(oh: OfficeHours): string {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [...oh.days].sort((a, b) => a - b);
  let dayText = days.map((d) => names[d]).join(', ');
  if (days.length >= 3) {
    const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
    if (consecutive) dayText = `${names[days[0]]}–${names[days[days.length - 1]]}`;
  }
  return `${dayText} ${oh.start}–${oh.end} (${oh.tz.replace('_', ' ')})`;
}
