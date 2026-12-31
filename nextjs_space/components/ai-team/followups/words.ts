// Every line the follow-up screens can show, in one place.
// Lines under "Approved" are the words of the design note. Lines under "Not drawn" are the words NP - Compliance Reviewer gave.

const count = (n: number) => `${n} ${n === 1 ? 'email' : 'emails'}`;

export const APPROVED = {
  ask: (n: number, name: string) => `Approve ${count(n)} to ${name}?`,
  approveAll: (n: number) => `Approve all ${n}`,
  notNow: 'Not now',
  addAddress: 'Add address',
  addName: 'Add your name',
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
    no_sender_name: 'Your name is missing, so the follow-ups are paused. Add it in Practice Information, then resume.',
    review_changed: 'Something in these emails changed after you approved them, so they will not go out. Stop these follow-ups, then review the remaining emails in Follow-Ups.',
    email_changed: 'The email address changed after you approved these emails, so they will not go out. Stop these follow-ups, then approve new ones.',
    approval_missing: 'We couldn’t verify the approval for these emails, so they will not go out. Stop these follow-ups, then review the remaining emails in Follow-Ups.',
    send_uncertain: 'We couldn’t confirm whether the last email was sent. It may have arrived, so it won’t be offered again. Stop these follow-ups, then review the remaining emails in Follow-Ups.',
    send_failed: 'The last email wasn’t sent, so the later ones are on hold. Stop these follow-ups, then review the remaining emails in Follow-Ups.',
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

/**
 * "Jan 19, 9 AM Eastern time", in the zone the emails are planned in. Without a zone, or in a browser that cannot name
 * one, it is the plain day.
 */
export function plannedAt(iso: string, zone?: string): string {
  if (!zone) return plannedDay(iso);
  try {
    const at = new Date(iso), part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options });
    const time = part({ hour: 'numeric', minute: '2-digit' }).format(at).replace(':00', '');
    // TypeScript's list of names stops before "longGeneric".
    const name = part({ timeZoneName: 'longGeneric' as 'long' }).formatToParts(at).find(piece => piece.type === 'timeZoneName')?.value ?? '';
    return `${part({ month: 'short', day: 'numeric' }).format(at)}, ${time} ${name.replace(/ Time$/, ' time')}`.replace(/\s+/g, ' ').trim();
  } catch { return plannedDay(iso); }
}

const emails = (n: number, test: boolean) => `${n} ${test ? 'test ' : ''}${n === 1 ? 'email' : 'emails'}`;

// ── Reviewing one partner at a time ──
// Lines under "Drawn" are the words of the design (older-follow-up-states). Lines under "Added" are not in the design.
export const REVIEW = {
  // Drawn: the list of partners
  enroll: 'Enroll Contacts',
  choose: (sequence: string) => `Choose referral partners for the ${sequence} sequence. You’ll review one partner at a time.`,
  selectAll: 'Select All',
  selectTip: 'Select All adds partners to the review list.',
  selected: (n: number) => `${n} ${n === 1 ? 'partner' : 'partners'} selected`,
  review: 'Review',
  cancel: 'Cancel',
  loading: 'Loading partners…',
  loadingMore: 'Getting your referral partners.',
  noPartners: 'No referral partners yet',
  noPartnersMore: 'Add a referral partner to review their follow-up emails.',
  addPartner: 'Add a partner',
  noneEligible: 'No partners can be reviewed yet',
  loadFailed: 'Couldn’t load partners',
  loadFailedMore: 'Try loading your referral partners again.',
  // Drawn: one partner
  progress: (at: number, all: number) => `Partner ${at} of ${all}`,
  preparing: (first: string) => `Preparing ${first}’s review…`,
  preparingMore: 'Getting the emails and planned dates.',
  check: 'Check each email and when it can go out.',
  askTest: (n: number) => `Approve ${emails(n, true)}?`,
  checkTest: (name: string) => `Review the test copies for ${name}.`,
  partner: 'Partner', from: 'From', partnerEmail: 'Partner email', deliversTo: 'Delivers to',
  testMode: 'Test mode',
  testModeMore: (inbox: string) => `Delivers to your inbox, ${inbox}. The subject starts with [TEST].`,
  testNotice: 'These test emails go to your own inbox.',
  testNoticeMore: 'Dates can move. You can stop the test emails before they go out.',
  saving: (first: string) => `Saving ${first}’s approval…`,
  savingMore: 'We’ll show the result when it’s confirmed.',
  next: 'Next', skip: 'Skip', exit: 'Exit',
  approvedFor: (name: string) => `Approved for ${name}`,
  kept: 'Kept for review',
  keptMore: (first: string) => `${first}’s emails are saved in Follow-Ups. Nothing was scheduled.`,
  skipped: (name: string) => `${name} skipped`,
  skippedMore: (first: string) => `Nothing was scheduled for ${first}.`,
  changed: 'This review changed',
  changedMore: 'The email details have changed. Load a fresh review before you approve.',
  loadFresh: 'Load fresh review',
  unsure: 'Checking the approval result',
  unsureMore: (first: string) => `We can’t confirm whether ${first}’s follow-ups started. Check the result before trying again.`,
  checkResult: 'Check result',
  ended: 'Review ended',
  endedMore: 'Earlier approvals stay in place. Any drafts you kept are available in Follow-Ups. Unreviewed partners were left out.',
  viewResults: 'View results',
  results: 'Partner review results',
  resultsMore: 'Each partner’s result is shown below.',
  back: 'Back to Follow-Ups',
  // Drawn: the result of each partner
  rowApproved: 'Approved', rowSkipped: 'Skipped', rowBlocked: 'Blocked', rowFailed: 'Couldn’t prepare', rowUnsure: 'Checking result',
  rowKeptMore: 'Nothing scheduled. Open Follow-Ups to review these emails.',
  rowSkippedMore: 'This partner was skipped. Nothing was scheduled.',
  rowFailedMore: 'Nothing was scheduled. Try preparing this review again.',
  rowUnsureMore: 'We can’t confirm the approval yet. Check the result before trying again.',
  // Drawn: the first email, sent on its own
  box: 'Show me follow-ups to review after this email.',
  boxHint: 'You’ll approve the follow-ups separately.',
  badAddress: 'Enter a valid email address. Check the address before sending.',
  noRoute: 'Confirm a valid address to see where this email will go.',
  updates: (first: string, before: string, after: string) => `Sending will update ${first}’s saved email from ${before} to ${after}.`,
  sending: 'Sending the first email…',
  notSent: 'The first email wasn’t sent',
  notSentMore: 'Your draft is still here. No follow-up review was created.',
  backToDraft: 'Back to draft',
  sendUnsure: 'Checking the first email',
  sendUnsureMore: 'We can’t confirm whether the first email was sent. Check the result before trying again. Follow-up review is on hold.',
  sent: 'First email sent',
  sentTest: 'Test email sent to your inbox',
  sentOnly: 'Email sent',
  sentOnlyMore: 'You can return to the referral partner when you’re ready.',
  backToContact: 'Back to contact',
  waits: 'Follow-ups await approval',
  waitsMore: (first: string) => `Review the later emails for ${first} before they can go out.`,
  waitsTest: 'Test follow-ups await approval',
  waitsTestMore: 'Review the test copies before they go to your inbox.',
  reviewThem: 'Review follow-ups',
  reviewTest: 'Review test follow-ups',
  laterApproved: 'Follow-ups approved',
  laterKept: 'Follow-ups kept for review',
  laterKeptMore: 'The later emails are saved in Follow-Ups and still await approval.',
  laterFailed: 'Couldn’t prepare follow-ups',
  laterFailedMore: 'The later emails haven’t been scheduled. Try preparing the follow-up review again.',
  retryReview: 'Retry follow-up review',
  // Drawn: why a partner cannot be reviewed
  missing: (first: string) => `Add ${first}’s email address`,
  missingMore: 'This partner needs a valid email address before you can review follow-ups.',
  editContact: 'Edit contact',
  plan: 'Your plan’s limit is reached',
  planMore: 'Your plan’s follow-up limit is reached. Follow-Ups shows your current sequences.',
  viewFollowups: 'View Follow-Ups',
  daily: 'Today’s email limit is reached',
  existing: (first: string) => `${first} already has follow-ups`,
  existingMore: 'Open the existing follow-ups to see what’s planned or held.',
  optedOutMore: (first: string) => `${first} asked not to get emails from you. No more emails will go to ${first} from your account.`,
  denied: 'You can’t open this review',
  deniedMore: 'Return to Follow-Ups to see the reviews available to your account.',
  // Drawn: held and stopped
  heldRow: 'Held',
  held: {
    approval_missing: 'We couldn’t verify the approval for these emails. Review the remaining emails before they can go out.',
    email_changed: 'This partner’s email address changed. Review the remaining emails for the new address before they can go out.',
    // Added
    send_uncertain: 'We couldn’t confirm whether the last email was sent. It may have arrived, so it won’t be offered again. The later emails are on hold.',
    send_failed: 'The last email wasn’t sent. The later emails are on hold.',
    review_changed: 'Something in these emails changed after you approved them. Review the remaining emails before they can go out.',
  } as Record<string, string>,
  heldHelp: 'Resume is unavailable. Stop these follow-ups, then start a new review for the unsent emails.',
  stopped: 'The remaining emails won’t go out. Any email already being sent can’t be recalled.',

  // ── Added ──
  tryAgain: 'Try again',
  close: 'Close',
  loadingReview: 'Loading this review…',
  openFailed: 'Couldn’t load this review',
  openFailedMore: 'Nothing was scheduled. Try loading it again.',
  refreshFailed: 'We couldn’t check these emails again, so they can’t be approved yet. Load a fresh review.',
  answered: 'These emails were already answered somewhere else. Reload the page to see the result.',
  reviewRemaining: 'Review remaining emails',
  unclearLeftOut: 'One earlier email may have arrived. We couldn’t confirm it, so it isn’t included here.',
  nothingLeft: 'No emails are left to review',
  nothingLeftMore: 'There is nothing more to approve for this partner.',
  cannot: 'These follow-ups can’t be reviewed now',
  cannotMore: 'Nothing was scheduled for this partner.',
  startFailed: 'The follow-ups didn’t start',
  noSequence: 'No follow-up sequence is ready',
  noSequenceMore: 'We couldn’t find one active follow-up sequence, so there is nothing to review yet.',
  repeated: 'This email address is already in your list',
  repeatedMore: (name: string) => `${name} uses the same email address. Only the first partner with an address can be reviewed.`,
  rowMissing: 'Needs an email address',
  rowExisting: 'Already has follow-ups',
  stillUnsure: 'We still can’t confirm it. Wait a moment, then check again.',
  notFoundYet: 'We found no record of this email yet. Wait a moment, then check again. You can also go back to your draft. If the first try arrived, sending again won’t make a second copy.',
  checkingRoute: 'Checking where this email will go…',
  routeFailed: 'We couldn’t check where this email will go, so it can’t be sent yet.',
  noAddressYet: (first: string, after: string) => `Sending will save ${after} as ${first}’s email address.`,
  notStarted: 'This approval was not received. Check the emails, then approve again.',
  waiting: 'Waiting for your review',
  waitingMore: 'Nothing goes out for these partners until you approve.',
  pendingRow: 'Not answered yet.',
  sequenceCard: (name: string) => `Sequence: ${name}`,
  sequenceMore: 'You read and approve the emails for each partner before anything is scheduled.',
  pageFailed: 'Your follow-ups could not be loaded.',
  onHold: 'On hold',
  resumeOff: 'Resume is unavailable right now.',
};

/** What is confirmed: how many went out, how many are planned, and when the next one goes. Test copies are never called sent to the partner. */
export function approvedLine(a: { sent: number; testSent: number; remaining: number; nextSendAt: string | null; timeZone?: string; test: boolean; deliveryTo?: string; later?: boolean }): string {
  const out = a.test ? a.testSent : a.sent, next = a.remaining && a.nextSendAt ? plannedAt(a.nextSendAt, a.timeZone) : '';
  if (a.test) return [out ? `${emails(out, true)} sent to your inbox${a.deliveryTo ? `, ${a.deliveryTo}` : ''}.` : '', a.remaining ? `${emails(a.remaining, true)} planned${next ? `. The next one is planned for ${next}` : ''}.` : ''].filter(Boolean).join(' ');
  if (a.later && !out) return `${a.remaining} later ${a.remaining === 1 ? 'email is' : 'emails are'} planned.${next ? ` The first is planned for ${next}.` : ''}`;
  return [out ? `${emails(out, false)} ${out === 1 ? 'was' : 'were'} sent.` : '', a.remaining ? `${a.remaining} ${a.remaining === 1 ? 'follow-up is' : 'follow-ups are'} planned.` : '', next ? `The next one is planned for ${next}.` : ''].filter(Boolean).join(' ');
}
