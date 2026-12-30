/** Word for word from the approved design 2026-12-30_graphic-artist_ui_website-start, except where marked. */
export const START = {
  title: 'Start your website', lead: 'Pick a look. Webster fills your first draft from your Practice Information. Visitors see nothing until you put it live.',
  looks: 'Looks', seeAll: (count: number) => `See all ${count} looks`, all: 'All looks', allLead: 'You can change the look later.',
  sample: 'Care that listens', fits: 'Fits your practice best',
  goal: 'What should your website help people do?', goalLabel: 'One sentence is enough. You can skip this.', goalExample: 'Help adults book a first video visit with me.', noPatients: 'Do not include names or details of patients.',
  question: (now: number, all: number) => `Question ${now} of ${all}`, recommended: 'Recommended', own: 'Or type your own answer',
  next: 'Continue', back: 'Back', skip: 'Skip', make: 'Make my draft',
  making: 'Webster is making your first draft', reading: 'Reading your Practice Information', read: 'Practice Information read', writing: 'Writing your pages', leave: 'You can leave this page. Webster keeps working.', stop: 'Stop',
  noInfo: 'Add your Practice Information first', noInfoMore: 'Webster needs at least your name and services to make your first draft.', addInfo: 'Add Practice Information',
  stopped: 'You stopped the draft', stoppedMore: 'No draft was saved. Your look and answers are still here.', change: 'Change my answers',
  failed: 'Your draft was not made', failedMore: 'Something went wrong, and no draft was saved. Your look and answers are still here.', again: 'Try again', help: 'Get help',
  // Not approved yet. The design says "Checking the pages on phone and computer", which the app cannot truthfully say.
  checking: 'Checking the pages', starting: 'Starting', stopping: 'Stopping', done: 'Done: ', now: 'Now: ',
} as const;
