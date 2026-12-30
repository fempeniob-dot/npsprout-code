/** Plain words for the few jobs that wait for one tap. Client-safe: no server imports here. */
export type WaitingAction = { tool: string; title: string; summary: string; preview?: Record<string, unknown>; /** The follow-ups that started after the approval. */ runId?: string };
/** Several emails to one person: always read and approved on their own card, never from a list. */
export const isFollowups = (action?: { tool: string } | null) => action?.tool === 'np_start_followups';
export type OneTapWords = {
  /** The button that does it, and the one that throws it away. */
  go: string; no: string;
  lines: string[];
  /** Why this one waits, when the reason isn't obvious from the job itself. */
  reasons: string[];
  email?: { to: string; subject: string; body: string };
};

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const list = (value: unknown) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

/** The change has not happened, so "Removed" reads "Remove". */
const notYet = (line: string) => line.replace(/^Removed\b/, 'Remove').replace(/^Changed\b/, 'Change').replace(/^Added\b/, 'Add');

export function oneTapWords(action: WaitingAction): OneTapWords {
  const p = action.preview || {};
  const lines = list(p.lines), reasons = list(p.reasons);
  switch (action.tool) {
    case 'np_change_website':
      return { go: 'Save it in my draft', no: 'Throw it away', lines: lines.map(notYet), reasons };
    case 'np_publish_website':
      return { go: 'Put it live', no: 'Not yet', lines, reasons };
    case 'np_update_practice_info':
      return { go: 'Change it', no: 'Leave it as it is', lines, reasons };
    case 'np_send_outreach':
    case 'np_reply_inbox':
      return { go: action.tool === 'np_reply_inbox' ? 'Send reply' : 'Send email', no: 'Throw it away', lines, reasons, email: { to: text(p.to), subject: text(p.subject), body: text(p.body) } };
    case 'np_enrich_referrals':
      return { go: 'Find their details', no: 'Not now', lines: [text(p.contacts), text(p.quotaRemaining) && Number(p.quotaRemaining) >= 0 ? `${text(p.quotaRemaining)} lookups left today` : ''].filter(Boolean), reasons };
    case 'np_create_followup_sequence':
      return { go: 'Save it', no: 'Throw it away', lines: text(p.stepsPreview).split('\n').filter(Boolean), reasons };
    case 'np_start_followups':
      return { go: 'Read them', no: 'Not now', lines: [], reasons: [] };
    default:
      return { go: 'Go ahead', no: 'Not now', lines, reasons };
  }
}

/** The button says what it will do. Emails are counted out loud, because they can't be taken back. */
export function approveLabel(ticked: number, emails: number, all: number) {
  if (!ticked) return 'Tick what you want done';
  const mail = emails === 1 ? '1 email' : `${emails} emails`;
  if (emails === ticked) return `Send ${mail}`;
  if (emails) return `Approve ${ticked} and send emails`;
  return all === 1 ? 'Approve it' : ticked === all ? `Approve all ${all}` : `Approve ${ticked}`;
}

/** What the card says once it is settled. */
export const SETTLED: Record<string, string> = { executed: 'Done', cancelled: 'Thrown away', failed: "Didn't go through", executing: 'Working' };

/** The full list of what the team stops for. The server enforces it; this is how we say it. */
export const STOPS_FOR = [
  'Spending money', 'Writing to someone', 'Putting website changes live',
  'Changing your booking link or web address', 'Showing patient reviews on your site',
  'Putting your website online for the first time', 'A change right after reading an email, file or web page someone else wrote',
];
