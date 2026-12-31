// Every line the follow-up screens can show, in one place.
// Lines under "Approved" are the words of the design note. Lines under "Not drawn" are the words NP - Compliance Reviewer gave.

const count = (n: number) => `${n} ${n === 1 ? 'email' : 'emails'}`;

export const APPROVED = {
  ask: (n: number, name: string) => `Approve ${count(n)} to ${name}?`,
  approveAll: (n: number) => `Approve all ${n}`,
  notNow: 'Not now',
  addAddress: 'Add address',
  tryAgain: 'Try again',
  read: 'Read',
  close: 'Close',
  rightAway: 'Right after you approve',
  plannedFor: (date: string) => `Planned for ${date}`,
  sentToday: 'Sent today',
  sentOn: (date: string) => `Sent ${date}`,
  willNotGo: 'Will not go out',
  task: 'Task for you, not sent by email',
  noticeLead: 'The follow-ups go out on their own, with no further tap.',
  notice: (first: string) => `Dates can move. You can stop them any time before they are sent. They also stop if ${first} replies to the email or opts out.`,
  on: 'Follow-ups are on',
  stop: 'Stop follow-ups',
  stopped: 'Follow-ups stopped',
  counts: (sent: number, left: number) => `${count(sent)} ${sent === 1 ? 'was' : 'were'} sent.${left ? ` The other ${left === 1 ? 'one' : left} will not go out.` : ''}`,
  notSent: 'The first email was not sent',
  noneWillGo: 'No follow-ups will go out.',
  replied: (name: string) => `${name} replied`,
  optedOut: (name: string) => `${name} opted out`,
  stoppedLead: 'The follow-ups stopped.',
  repliedStep: (first: string) => `Next step: write back to ${first}. Nothing is sent until you approve it.`,
  optedOutStep: (first: string) => `${first} asked not to get emails from you, so no more emails will go to ${first} from your account.`,
  reply: (first: string) => `Reply to ${first}`,
  ok: 'OK',
  planStep: 'Plan a step without email',
  stripReplied: (who: string) => `${who} replied.`,
  stripOptedOut: (who: string) => `${who} opted out.`,
  seeIt: 'See it',
};

// ── Not drawn ──
export const OPEN = {
  approveOne: 'Approve',
  kept: 'Nothing was sent. The emails are kept.',
  lookAgain: 'Look at them again',
  readThem: 'Read them',
  setUpReplies: 'Set up reply address',
  testBeforeSend: (n: number, first: string) => `Test mode is on. ${n === 1 ? 'This email goes' : 'These emails go'} only to your own inbox, not to ${first}.`,
  testDone: 'Test copies went only to you.',
  // One email: the notice for several emails would promise more than there is.
  onlyThis: 'Only this email is sent when you approve.',
  oneLater: 'This email goes out on its own, with no further tap.',
  oneLaterMore: 'The date can move. You can stop it any time before it is sent.',
  noMore: 'No more emails will go out',
  tasks: (n: number) => (n === 1 ? 'The other step is a task for you.' : `The other ${n} steps are tasks for you.`),
  testCopyToday: 'Test copy to you today',
  testCopyOn: (date: string) => `Test copy to you ${date}`,
  testStopped: 'Test copies went only to you. No follow-ups will go out.',
  paused: 'Follow-ups are paused',
  pausedRow: 'Paused',
  resume: 'Resume follow-ups',
  pausedBecause: {
    member: 'You paused them. Nothing goes out until you resume.',
    no_reply_address: 'Your reply address is not working, so the follow-ups are paused. Set it up, then resume.',
    no_address: 'Your practice address is missing, so the follow-ups are paused. Add it, then resume.',
    email_changed: 'The email address changed after you approved these emails, so they will not go out. Stop these follow-ups, then approve new ones.',
  } as Record<string, string>,
  pausedOther: 'Nothing goes out while they are paused.',
  done: 'Follow-ups are done',
  failedAction: 'That did not go through. Try again.',
  /** Pause or resume without a readable answer: it may have been saved. */
  failedChange: 'We could not tell if this worked. Emails may still go out. Reload the page to check.',
  failedStop: 'We could not confirm the stop. Emails may still go out. Try again.',
  failedLoad: 'Your follow-ups could not be loaded. Try again in a moment.',
};

/** "Dr. Lena Park" → "Lena". */
export function firstNameOf(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length > 1 && /^(dr|mr|mrs|ms|mx|prof)\.?$/i.test(words[0])) words.shift();
  return words[0].replace(/,$/, '');
}

const format = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString('en-US', options);
/** "Tuesday, January 5" */
export const plannedDay = (iso: string) => format(iso, { weekday: 'long', month: 'long', day: 'numeric' });
/** "December 30" */
export const pastDay = (iso: string) => format(iso, { month: 'long', day: 'numeric' });
export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
