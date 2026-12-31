/**
 * Every line the website builder says to a member, in one place so it can be checked as a whole.
 * Lines marked "approved" are word for word from the approved design. Change those only with a new approval.
 */
export const BUILDER = {
  // approved
  greeting: 'Tell me what to change on your website, or circle it on the preview.',
  // On a computer only. The approved note removes these; its approved desktop picture shows them.
  starters: ['Change my hours', 'Add a new section', 'Make the top friendlier'],
  placeholder: 'Tell Webster what to change',
  placeholderShort: 'What to change?',
  placeholderPart: 'What should change here?',
  circle: 'Circle a part', circleShort: 'Circle', pick: 'Pick from a list', cancel: 'Cancel',
  draw: 'Circle the part you want to change.',
  found: (part: string) => `You circled ${part}. Is that right?`,
  says: (words: string) => `It says: ${words}`,
  yes: 'Yes, this part', no: 'No, not this',
  wrong: 'Which part did you mean?', nothing: 'Nothing has changed.', again: 'Circle again', all: 'All parts',
  working: (part?: string) => `Changing your ${part || 'website'}`,
  workingMore: 'Writing the change, then checking the page.', liveStays: 'Your live website stays as it is.', stop: 'Stop',
  failed: 'That change did not work',
  failedCheck: 'The page did not pass its check, so nothing was changed.', failedOther: 'Something went wrong, so nothing was changed.',
  failedAi: 'The AI is not answering right now, so nothing was changed. Try again in a few minutes.',
  kept: 'Your words are saved in the box.', retry: 'Try again', reword: 'Say it another way',
  done: 'Changed in your draft', before: 'Before', after: 'After', onlyThis: 'Nothing else on your website changed.',
  undo: 'Undo', versions: 'Earlier versions',
  undoRefused: 'This part was changed again, so Undo cannot reverse it. Open Earlier versions.',
  live: 'Put it live', publish: (count: number) => `Put ${count} ${count === 1 ? 'change' : 'changes'} live?`,
  publishMore: 'Visitors will see it. To go back later, open Earlier versions.', publishYes: 'Yes, put it live', publishNo: 'Not yet',
  neverLive: 'Not live yet', waiting: (count: number) => `${count} ${count === 1 ? 'change' : 'changes'} not live`,
  older: 'Older website', olderMore: 'Your website was made in an older editor. Open My website to move it first, then I can change it for you. Nothing on it has changed.',
  versionsMore: 'Earlier versions brings your whole website back to how it was then. It goes to your draft first, so visitors see it only after you put it live.',
  next: 'Webster will do this next.',
  stripWorking: (part?: string) => `Webster is changing your ${part || 'website'}`,
  stripDone: (part?: string) => `Webster changed your ${part || 'website'} in the draft`,
  stripAsk: 'Webster has a question', stripFailed: "Webster's change did not work", see: 'See website',
  menu: 'Open menu', agents: 'Your agents', picker: (name: string) => `Choose agent, ${name} selected`,
  tagWorking: 'Changing this', tagFailed: 'Not changed', tagDone: 'Changed',

  // From the approved design 2026-12-30_graphic-artist_ui_builder-small-parts: ready answers.
  asks: 'Webster asks', answer: 'Or type your answer', answerShort: 'Answer', answerBelow: 'Or type your answer below.',

  // not drawn in the design, so not approved yet
  publishFirst: 'Put your website live?', publishFirstMore: 'Visitors will see it for the first time.',
  look: 'Look at these first:', unfinished: (count: number) => `Filler text or empty pictures are still in ${count} ${count === 1 ? 'place' : 'places'}.`,
  published: 'Your website is live with these changes.',
  stripUnknown: 'Webster may not have finished',
  notOnScreen: 'I change your website from here, not on your screen. Tell me what to change and I will put it in your draft.',
  liveNow: 'Live now', restore: 'Bring this back', restoreSure: 'Bring this version back to your draft?', restoreYes: 'Yes, bring it back', restored: 'That version is in your draft now.',
  close: 'Close', more: 'Show older ones', noVersions: 'There are no earlier versions yet.', undone: 'Undone. Your draft is back to how it was.',
  open: 'Open your website', edit: 'Change your website', start: 'Start my website', startMore: "You don't have a website yet. Start it once, and your team can change it from here.",
  yourWebsite: 'Your website', page: 'Page', talk: (name: string) => `Conversation with ${name}`, notSent: 'That did not reach NP Sprout. Check your connection and try again.',
  maybeSent: 'The connection was lost. Open this conversation again to see if your message arrived before you send it again.',
  notLoaded: "I couldn't load your website.", notPublished: 'Your website changed while this was open, or it could not be put live. Nothing new went live. Check the list and try again.', notRestored: 'That version could not be brought back. Nothing was changed.',
  // not drawn in the design: a website that was taken offline
  offline: 'Offline', publishAgainMore: 'Visitors will see it again.',
} as const;

/**
 * The finished notice and the waiting request, word for word from the "Addition" section of
 * 2026-12-30_graphic-artist_ui_website-builder. "Nothing was changed." is only for when the app knows it.
 */
export const JOBS = {
  finished: (name: string) => `${name} finished`, failed: (name: string) => `${name} could not finish`, unknown: (name: string) => `${name} may not have finished`,
  website: {
    finished: { text: 'Your website change is ready in your draft.', link: 'See it' },
    failed: { text: 'Nothing was changed.', link: 'See what happened' },
    unknown: { text: 'Check your draft to see if anything was saved.', link: 'Check my draft' },
  },
  other: {
    finished: { text: 'Open it to check the result.', link: 'Open it' },
    failed: { text: 'Nothing was changed.', link: 'See what happened' },
    unknown: { text: 'Open it to see if anything was saved.', link: 'Open it' },
  },
  // not approved yet
  start: { text: 'Your first draft is ready.', link: 'See it' },
  close: 'Close',
  waiting: 'Waiting to start',
  behind: (ahead: number) => `Webster makes one website change at a time. ${ahead > 1 ? 'This one starts after the changes ahead of it.' : 'This one starts after the current change.'}`,
  cancel: 'Cancel request', canceled: 'Request canceled. It made no changes.',
  // from the approved failed card
  again: 'Try again',
  // not approved yet
  rest: 'Some changes were saved. The rest was not finished.', asked: (words: string) => `You asked: “${words}”`,
  cutOff: 'I was cut off before I could finish the rest.', refused: 'I could not finish the rest.',
  // Always after a line that already says the work may not have finished, so it is not said twice.
  check: 'Check what was saved or sent before you try again.',
  passed: (name: string) => `I passed your request to ${name}. Open ${name} to see the next step.`,
} as const;

/**
 * Moving an older website into this builder. Word for word from move.html of
 * 2026-12-30_graphic-artist_ui_website-move-and-settings, except the lines under "not drawn".
 */
export const MOVE = {
  offerTitle: 'Move your website here',
  offer: 'We make a copy that you can change here.', offerLive: 'Visitors keep seeing your website as it is now until you put the copy live.',
  changes: 'What changes in the copy:', move: 'Move my website',
  moving: 'Copying your website', liveStays: 'Your live website stays as it is.', stop: 'Stop',
  failedTitle: 'Your website was not moved', failed: 'Something went wrong while copying.', liveSame: 'Your live website has not changed.',
  retry: 'Try again', help: 'Get help',
  cannotTitle: 'We cannot move this website yet', cannot: 'Our team needs to look at it first.', askHelp: 'Ask for help',
  ready: 'Your copy is ready', check: (count: number) => `Your copy is ready. Check ${count} ${count === 1 ? 'thing' : 'things'}`,
  fix: 'Fix with Webster', leave: 'Leave it like this',
  confirmTitle: 'Put your new website live?', confirm: 'It replaces the website visitors see now. Your web address stays the same.', noWayBack: 'You cannot switch back to the older website yourself.',
  status: 'Copy not live', show: 'Show', copy: 'Your copy', now: 'Live now', liveCaption: 'Your live website',
  // Webster's line in the conversation, one for each state.
  say: {
    offer: 'Your website was made in an older editor. Move it here first, then I can change it for you.',
    moving: 'I am copying your website now.',
    moved: 'Your copy is ready. Compare it with your live website, then tell me what to change.',
    failed: 'The copy did not work. Your live website has not changed.',
    cannot: 'I cannot copy this website yet. Our team can look at it with you.',
    live: 'Check it once more before visitors see it.',
  },

  // not drawn in the design, so not approved yet
  sayNeverLive: { moved: 'Your copy is ready. Tell me what to change.', failed: 'The copy did not work.' },
  fixWords: (list: string) => `Help me fix these in my copy. ${list}`,
  notChecked: 'That did not work. Check your connection and try again.',
  preview: (page: string) => `Your website as it is now: ${page}`,
} as const;

/**
 * The website settings page. Word for word from settings.html of
 * 2026-12-30_graphic-artist_ui_website-move-and-settings, except the lines under "not drawn".
 */
export const SETTINGS = {
  menu: 'Website settings', title: 'Website settings', back: 'Back to website',
  doing: 'How it is doing', ending: 'Offline and delete',
  change: 'Change', open: 'Open', setUp: 'Set up', see: 'See', close: 'Close', cancel: 'Cancel',

  address: 'Web address', newAddress: 'New web address', addressHint: 'Use small letters, numbers and dashes.',
  oldStops: 'Your old address will stop working right away.', oldStopsMore: 'Links, QR codes and printed cards that use it will no longer open your website.',
  changeAddress: 'Change address',

  share: 'Share your website', shareValue: 'Copy the link or get a QR code', copyLink: 'Copy link', download: 'Download QR code',
  qr: 'People who scan this code open your website. You can print it on cards and flyers.',

  domain: 'Your own domain', noDomain: 'None yet',
  waitingRecords: (name: string, count: number) => `${name}, waiting for ${count} ${count === 1 ? 'record' : 'records'}`,
  waitingTeam: (name: string) => `${name}, waiting for our team`, domainLive: (name: string) => `${name}, live`,
  connect: 'Connect a domain you already own. You cannot buy one here yet.', yourDomain: 'Your domain',
  connectHint: 'You add two records where you bought it. Then our team does the last step.', continue: 'Continue',
  addRecords: 'Add these two records on the website where you bought', hourly: 'We check every hour.',
  record: (number: number, type: string) => `Record ${number}, type ${type}`, found: 'Found', notFound: 'Not found yet',
  recordName: 'Name', recordValue: 'Value', copyName: 'Copy name', copyValue: 'Copy value',
  keepsWorking: 'Your npsprout.com address keeps working while you do this.',
  checkNow: 'Check now', another: 'Use another domain', remove: 'Remove', removeDomain: 'Remove domain',
  bothFound: 'Both records are found.', teamNext: 'Our team does the last step.', untilThen: 'Until then, visitors use your npsprout.com address.',
  canUse: 'Visitors can use', worksToo: 'Your npsprout.com address works too.',

  booking: 'Booking link', bookingHint: 'Every booking button on your website opens this page.', https: 'Start the link with https://',
  saveDraft: 'Save to draft', notSaved: 'This was not saved. Check your internet connection and try again.', retry: 'Try again',
  savedTitle: 'Saved in your draft.', savedMore: 'Visitors see it after you put it live.', seeIt: 'See it on my website',

  search: 'Search details', searchValue: 'What Google and others may show', page: 'Page', pageTitle: 'Title', description: 'Description',
  looks: 'How it can look in search', otherWords: 'Search engines may show other words.',

  visits: 'Visits', noVisits: 'No visits yet', views: (count: number) => `${count} page ${count === 1 ? 'view' : 'views'} in the last 30 days`,
  numbers: { views: 'Page views', booking: 'Booking clicks', phone: 'Phone clicks', contact: 'Contact clicks' },
  visitsNote: 'Last 30 days. A click is not an appointment or a call. Visitors who ask not to be tracked are not counted.',
  noVisitsMore: 'No visits counted yet. Share your link to bring people to your website.',

  health: 'Health check', checking: 'Checking now', notCheckedYet: 'Not checked yet', checked: (date: string) => `Checked ${date}`,
  checkingTitle: 'Checking your live website', checkingMore: 'This can take up to a minute. You can leave this page.',
  needsLive: 'The check works on a live website. Put your website live first, then come back.', goToSite: 'Go to my website',
  scores: { speed: 'Speed on a phone', search: 'Search basics', accessibility: 'Accessibility', technical: 'Technical quality' },
  scoresNote: 'Scores from an automatic Google test, out of 100. 90 or more is good. The test does not find every problem, and a high score does not promise a better place in search.',
  askSpeed: 'Ask Webster about speed', checkAgain: 'Check again',

  isLive: 'Your website is live', canOpen: 'Visitors can open it.', takeOffline: 'Take offline',
  isOffline: 'Your website is offline', cannotOpen: 'Visitors cannot open it.', putLive: 'Put it live',
  delete: 'Delete website', deleteValue: 'Take it offline and remove it', deleteAction: 'Delete',
  offlineTitle: 'Take your website offline?', offlineMore: 'Visitors cannot open it until you put it live again. Your draft, earlier versions and settings stay.',
  keepOnline: 'Keep it online', takeItOffline: 'Take it offline',
  deleteTitle: 'Delete your website?', deleteMore: 'Your website goes offline. Your draft, earlier versions and website settings are removed. If you use your own domain, it is disconnected.',
  safetyCopy: 'NP Sprout keeps a safety copy for 90 days. Ask support if you want your website back, or if you want the copy deleted too.',
  typeDelete: 'Type DELETE to confirm', keep: 'Keep my website', deleteFailedTitle: 'Your website was not deleted',

  // not drawn in the design, so not approved yet
  loading: 'Loading your settings', notLoaded: "I couldn't load your website settings.",
  addressNotSaved: 'The address was not changed. Check your internet connection and try again.', addressSaved: 'Your web address changed.',
  linkCopied: 'Copied.', linkNotCopied: (text: string) => `It could not be copied. Select it here: ${text}`, qrFailed: 'The QR code could not be made.', qrLabel: 'QR code that opens your website',
  checkedDomain: 'Checked just now.', copyOfRecord: (label: string, number: number) => `${label} of record ${number}`,
  offlineDomain: (name: string) => `${name} is connected. Your website is offline, so visitors cannot open it.`,
  removeTitle: 'Remove your domain?', removeMore: (name: string) => `Visitors can no longer open your website at ${name}.`, stillWorks: 'Your npsprout.com address keeps working.', keepDomain: 'Keep domain',
  domainFailed: 'That did not work. Check your internet connection and try again.',
  left: (count: number) => `${count} ${count === 1 ? 'character' : 'characters'} left`,
  checkWebsite: 'Check your website', checkFailed: 'The check did not work.', olderScores: 'The scores below are from the last check that worked.',
  speedWords: (score: number) => `Please make my website faster on a phone. Its speed score is ${score} out of 100.`,
  offlineFailed: 'Your website was not taken offline. Check your internet connection and try again.',
  deleteUnknown: 'We could not tell if your website was deleted. Open this page again to check.',
  noBooking: 'None yet',
} as const;

// From the approved design 2026-12-30_graphic-artist_ui_website-start, unless a line says it is not drawn.
export const FIRST = {
  ready: 'Your first draft is ready', hidden: 'Visitors cannot see it.',
  // "1 thing is missing. It is marked on the page." is not drawn.
  missingCount: (count: number) => (count === 1 ? '1 thing is missing. It is marked on the page.' : `${count} things are missing. They are marked on the page.`),
  addMissing: 'Add what is missing', look: 'Look around first',
  made: 'I made your first draft from your Practice Information. I did not guess what was missing.',
  // With nothing missing the second sentence is left out.
  madeAll: 'I made your first draft from your Practice Information.',
  // "Add 1 thing before you put it live" is not drawn.
  before: 'Before you put it live', beforeTitle: (count: number) => `Add ${count} ${count === 1 ? 'thing' : 'things'} before you put it live`,
  parts: { name: 'Name and credentials', headline: 'Headline', about: 'About text', services: 'Services', contact: 'Phone number or email' },
  missing: 'Missing', addOne: 'Add', notNow: 'Not now', tell: 'Tell me what is missing, or press Add.',
  // Not drawn: what "Add" puts in the box, not sent.
  add: { name: 'Add my name and credentials: ', headline: 'Use this headline: ', about: 'Add this about me: ', services: 'Add my services: ', contact: 'Add my phone number or email: ' },
  dialog: 'Put your website live', goTitle: 'Put your website live?',
  goMore: (address: string) => `Visitors will see it for the first time at ${address}.`,
  check: 'The five required parts are there. Check every fact before visitors see it.',
  liveTitle: 'Your website is live', liveMore: (address: string) => `Visitors can open it at ${address}.`,
  openIt: 'Open my website', copy: 'Copy link', live: 'Your website is live. Tell me when you want to change something.',
  // Not drawn.
  copied: 'Link copied.', notCopied: 'The link was not copied. You can copy it from here:',
} as const;

// From the approved design 2026-12-30_graphic-artist_ui_builder-small-parts.
export const SCREEN_SIZE = { label: 'Show the website as on a', computer: 'Computer', phone: 'Phone' } as const;

// From the approved designs 2026-12-30_graphic-artist_ui_add-photo and …_builder-small-parts, unless a line says it is not drawn.
export const PHOTO = {
  add: 'Add photo', ask: 'Ask Webster',
  // Not drawn.
  preparing: 'Opening your picture', thumb: 'The picture you chose',
  useDialog: 'Choose how to use your picture', useTitle: 'How should Webster use this picture?',
  useMore: 'Do not use a picture that shows a patient or patient information. Put it on your website only if you have the right to use it.',
  onWebsite: 'Put it on my website', asExample: 'Use it as an example only', cancel: 'Cancel',
  whereDialog: 'Choose a place for your photo', where: 'Where should this photo go?', circlePlace: 'Circle a place',
  exampleDialog: 'Use the picture as an example', exampleTitle: 'What should look like this?',
  exampleMore: 'Webster takes ideas for colors and layout. The picture itself does not go on your website.',
  whole: 'The whole website', circlePart: 'Circle a part',
  // "Adding your photo" without a place is not drawn.
  adding: (place?: string) => (place ? `Adding your photo to ${place}` : 'Adding your photo'), stop: 'Stop',
  type: 'This file does not work here', typeMore: 'Choose a photo saved as JPG, PNG or WebP.',
  big: 'This photo is too big', bigMore: 'Choose a photo of 25 MB or less.', another: 'Choose another photo',
  failed: 'Your photo was not added', failedMore: 'Something went wrong. Your website has not changed.', retry: 'Try again',
  // Not drawn.
  unsure: 'The connection was lost. Look at your website before you try again.',
  done: 'Photo added to your draft', description: 'Description for people who cannot see it:',
  change: 'Change description', save: 'Save',
  // Not drawn.
  notSaved: 'The description was not saved. Try again.',
} as const;

// From the approved design 2026-12-30_graphic-artist_ui_builder-small-parts, unless a line says it is not drawn.
export const VERSIONS = {
  show: 'Show 2 other versions', making: 'Making 2 other versions', makingMore: 'Your draft stays as it is until you choose.', stop: 'Stop',
  dialog: 'Choose a version', title: 'Which one do you want?', more: 'Your draft changes only after you choose.',
  now: 'What you have now', keep: 'Keep this', version: (n: number) => `Version ${n}`, use: (n: number) => `Use version ${n}`,
  count: (n: number) => `Version ${n} of 2`, next: 'Next version', previous: 'Previous version', keepMine: 'Keep what I have',
  failed: 'The other versions were not made', failedMore: 'Something went wrong. Your draft has not changed.', retry: 'Try again', cancel: 'Cancel',
  // Not drawn.
  unsure: 'The connection was lost. Look at your website before you try again.', notChosen: 'That did not work. Try again.', saving: 'Saving your choice',
} as const;
