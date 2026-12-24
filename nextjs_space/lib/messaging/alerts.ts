import { prisma } from '@/lib/db';
import webpush from 'web-push';

/**
 * IN-07: push alerts to the practice's phones (installed web app / phone browser).
 * Two triggers only — a handoff (the AI stopped and is waiting for a person) and a crisis message.
 * Everything else stays in the bell. Sending is best effort: a failed push never blocks a webhook.
 */

const CRISIS_RE = /\b(suicid\w*|kill(ing)? (myself|me|himself|herself|themselves)|end (my|his|her|their) life|want to die|don'?t want to (live|be alive|be here)|self[- ]?harm|hurt(ing)? myself|cut(ting)? myself|overdos\w*|took (all|too many) (of )?(my )?(pills|meds)|no reason to live|better off dead)\b/i;

/** Crisis language in an inbound message. Deliberately broad: a false alarm costs a glance, a miss costs more. */
export function detectCrisis(body: string): boolean {
  return CRISIS_RE.test(body || '');
}

export function pushConfigured() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let vapidReady = false;
function ensureVapid() {
  if (vapidReady) return true;
  if (!pushConfigured()) return false;
  webpush.setVapidDetails('mailto:support@npsprout.com', process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  vapidReady = true;
  return true;
}

export type PushPayload = { title: string; body: string; url: string; tag: string; kind: 'handoff' | 'crisis' | 'test' };

/** Send one payload to every device the practice registered. Drops subscriptions the push service says are gone. */
export async function sendPushToPractice(userId: string, payload: PushPayload) {
  if (!ensureVapid()) return { sent: 0, devices: 0, configured: false };
  const subs = await prisma.msgPushSubscription.findMany({ where: { userId } });
  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 600, urgency: payload.kind === 'crisis' ? 'high' : 'normal' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) gone.push(s.id);
        else console.error('[push] send failed', code, (e as Error)?.message);
      }
    }),
  );
  if (gone.length) await prisma.msgPushSubscription.deleteMany({ where: { id: { in: gone } } });
  if (sent) await prisma.msgPushSubscription.updateMany({ where: { userId, id: { notIn: gone } }, data: { lastSentAt: new Date() } });
  return { sent, devices: subs.length, configured: true };
}

function threadUrl(id: string) {
  return `/inbox?tab=messages&thread=${id}`;
}

/** The AI (or a rule) stopped on a thread and a person needs to pick it up. Flips handling to 'handed_off' and alerts. */
export async function handOffToStaff(conversationId: string, reason: string) {
  const c = await prisma.msgConversation.findUnique({ where: { id: conversationId }, include: { contact: { select: { name: true, phone: true } } } });
  if (!c || c.status !== 'open') return { ok: false as const };
  const who = c.contact.name || c.contact.phone;
  if (c.handling !== 'staff') {
    await prisma.$transaction([
      prisma.msgConversation.update({ where: { id: c.id }, data: { handling: 'handed_off' } }),
      prisma.msgMessage.create({
        data: { conversationId: c.id, direction: 'outbound', kind: 'system', body: `Handed off to staff: ${reason}`, authorType: 'system', authorName: 'AI assistant', deliveryStatus: 'received' },
      }),
    ]);
  }
  const push = await sendPushToPractice(c.userId, { kind: 'handoff', tag: `handoff-${c.id}`, title: `Handed off: ${who}`, body: reason, url: threadUrl(c.id) });
  return { ok: true as const, push };
}

/** An inbound message matched crisis language: tag the thread, stop the AI, alert every phone. */
export async function flagCrisis(conversationId: string, excerpt: string, at = new Date()) {
  const c = await prisma.msgConversation.findUnique({ where: { id: conversationId }, include: { contact: { select: { name: true, phone: true } } } });
  if (!c) return { ok: false as const };
  const who = c.contact.name || c.contact.phone;
  const tags = c.tags.includes('crisis') ? c.tags : [...c.tags, 'crisis'];
  const ops = [
    prisma.msgConversation.update({ where: { id: c.id }, data: { tags, crisisAt: at, ...(c.handling === 'ai' ? { handling: 'handed_off' } : {}) } }),
    prisma.msgMessage.create({
      data: {
        conversationId: c.id,
        direction: 'outbound',
        kind: 'system',
        body: c.handling === 'ai' ? 'Crisis language detected. The AI assistant stopped; staff alerted.' : 'Crisis language detected. Staff alerted.',
        authorType: 'system',
        authorName: 'System',
        deliveryStatus: 'received',
        createdAt: new Date(at.getTime() + 1),
      },
    }),
  ];
  await prisma.$transaction(ops);
  const push = await sendPushToPractice(c.userId, { kind: 'crisis', tag: `crisis-${c.id}`, title: `Crisis message: ${who}`, body: excerpt.slice(0, 140), url: threadUrl(c.id) });
  return { ok: true as const, push };
}
