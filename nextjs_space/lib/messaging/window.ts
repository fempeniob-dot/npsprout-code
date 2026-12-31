/**
 * IN-02 — Meta's 24-hour customer-service window.
 *
 * On Messenger (fb), Instagram (ig) and WhatsApp (wa) a business may send free-form
 * text only within 24 hours of the contact's last inbound message on that channel.
 * After that, Messenger and Instagram have to wait for the contact to write again;
 * WhatsApp may send a pre-approved template message. SMS and website chat have no such rule.
 */

export const WINDOW_MS = 24 * 60 * 60 * 1000;

export const WINDOW_CHANNELS = new Set(['fb', 'ig', 'wa']);

export type MessagingWindow = {
  /** Whether the 24-hour rule applies to this channel at all. */
  applies: boolean;
  /** True when free text may be sent right now. Always true when the rule does not apply. */
  open: boolean;
  /** When the current window closes (ISO), or null if it does not apply / never opened. */
  closesAt: string | null;
  /** Last inbound message time (ISO) the window is measured from. */
  lastInboundAt: string | null;
  /** Whether the channel allows an approved template once the window is closed. */
  templatesAllowed: boolean;
  /** Plain-language explanation to show when free text is blocked. */
  explanation: string | null;
};

/** Messenger and Instagram: the approved words. `name` is the contact's name, when we know it. */
function closedUntilTheyWrite(channel: string, name?: string | null) {
  const who = name?.trim();
  return `You can't reply now. ${channel === 'ig' ? 'Instagram' : 'Messenger'} allows a reply for 24 hours after their last message. You can write again when ${who ? `${who} does` : 'they do'}.`;
}

/** `lastInboundAt` must be the person's last message on this same channel: a text never opens the Messenger window. */
export function messagingWindow(channel: string, lastInboundAt: Date | null, now: Date = new Date(), name?: string | null): MessagingWindow {
  if (!WINDOW_CHANNELS.has(channel)) {
    return { applies: false, open: true, closesAt: null, lastInboundAt: lastInboundAt?.toISOString() ?? null, templatesAllowed: false, explanation: null };
  }
  const templatesAllowed = channel === 'wa';
  if (!lastInboundAt) {
    return {
      applies: true,
      open: false,
      closesAt: null,
      lastInboundAt: null,
      templatesAllowed,
      explanation: templatesAllowed
        ? 'This contact has not messaged you on WhatsApp yet, so only an approved template can be sent.'
        : closedUntilTheyWrite(channel, name),
    };
  }
  const closesAt = new Date(lastInboundAt.getTime() + WINDOW_MS);
  const open = now.getTime() < closesAt.getTime();
  return {
    applies: true,
    open,
    closesAt: closesAt.toISOString(),
    lastInboundAt: lastInboundAt.toISOString(),
    templatesAllowed,
    explanation: open
      ? null
      : templatesAllowed
        ? `The 24-hour reply time has ended. On WhatsApp you can send an approved template now. You can write freely after ${name?.trim() ? `${name.trim()} replies` : 'they reply'}.`
        : closedUntilTheyWrite(channel, name),
  };
}

/** Fill {{1}}, {{2}}… placeholders in an approved template body. */
export function renderTemplate(body: string, params: string[] = []) {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] ?? '');
}
