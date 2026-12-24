/**
 * IN-02 — Meta's 24-hour customer-service window.
 *
 * On Messenger (fb) and WhatsApp (wa) a business may send free-form text only
 * within 24 hours of the contact's last inbound message. After that, Messenger
 * has to wait for the contact to write again; WhatsApp may send a pre-approved
 * template message. SMS and website chat have no such rule.
 */

export const WINDOW_MS = 24 * 60 * 60 * 1000;

export const WINDOW_CHANNELS = new Set(['fb', 'wa']);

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

export function messagingWindow(channel: string, lastInboundAt: Date | null, now: Date = new Date()): MessagingWindow {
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
        : 'This contact has not messaged you on Messenger yet. Meta only allows replies within 24 hours of their last message.',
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
        ? 'It has been more than 24 hours since this contact last messaged you, so WhatsApp only allows an approved template until they write back.'
        : 'It has been more than 24 hours since this contact last messaged you. Messenger blocks new messages until they write back.',
  };
}

/** Fill {{1}}, {{2}}… placeholders in an approved template body. */
export function renderTemplate(body: string, params: string[] = []) {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n) - 1] ?? '');
}
