// Every line the dialog can show. Server messages are shown as the server writes them and are not listed here.

/** The words of the two approved design notes. */
export const APPROVED = {
  askTitle: 'Allow emails again?',
  ask: (first: string, day: string) => `${first} opted out on ${day}. Allow emails again only if ${first} has asked you in writing since then.`,
  keep: 'Keep blocked',
  asked: (first: string) => `${first} asked for emails`,
  foundTitle: (first: string) => `Did ${first} ask for emails again?`,
  found: (first: string, day: string) => `${first} opted out on ${day}. This email came after that. Read it before you answer.`,
  emailFrom: (from: string) => `Email from ${from}`,
  read: 'Read',
  readAgain: 'Read again',
  close: 'Close',
  different: 'Add a different request',
  yes: 'Yes, allow emails',
  addTitle: (first: string) => `Add ${first}’s request`,
  what: (first: string) => `What ${first} wrote`,
  onlyRequest: 'Add only the request. Leave out anything about a patient.',
  when: (first: string) => `Date ${first} wrote it`,
  allow: 'Allow emails',
  noText: (first: string) => `Add what ${first} wrote.`,
  noDate: (first: string) => `Add the date ${first} wrote it.`,
  future: 'This date is in the future. Check the date.',
  notSaved: (first: string) => `This was not saved. ${first} is still blocked. Try again.`,
  doneTitle: (first: string) => `You can email ${first} again`,
  done: 'Nothing was sent. The old follow-ups stay stopped.',
  ok: 'OK',
};

// ── Not drawn: waits for NP - Compliance Reviewer ──
export const OPEN = {
  loading: 'Loading.',
  notLoaded: 'This did not load. Try again.',
  notOpened: 'This did not open. Try again.',
  tryAgain: 'Try again',
  forEveryone: 'This address is on the do-not-email list for all members. It cannot be allowed here.',
  notBlocked: (first: string) => `${first} has not opted out.`,
};
