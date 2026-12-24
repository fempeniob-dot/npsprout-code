// Role-specific status dialogues for the Agent Screenshots presence banner.
// Lines are only ever shown for a real presence state derived from real events
// (see lib/browser-vision/screenshot-state.ts presenceFor); nothing here is a timer.
import type { AiAgent } from './agents';
import type { PresenceState } from '@/lib/browser-vision/screenshot-state';

export type DialogueKey = PresenceState | 'external' | 'searching' | 'screenshot_stale';

type Registry = Record<AiAgent['id'], Partial<Record<DialogueKey, string[]>>>;

export const STATUS_DIALOGUES: Registry = {
  ava: {}, // Standby: no fabricated task activity.
  sage: {
    queued: ['Lining up this plan so nothing gets skipped.', 'Waiting for the current step to finish before I start.'],
    preparing: ['Reading the page so my first move is the right one.', 'Getting my bearings on this screen.'],
    working: ['Working through the plan one step at a time.', 'Keeping the big picture while I handle this step.', 'Moving the week forward, one click at a time.'],
    waiting_for_page: ['Giving the page a moment to catch up.', 'Letting this screen finish loading before I continue.'],
    verifying: ['Checking the result before I call it done.', 'Making sure this step actually stuck.'],
    waiting_for_user: ['Your call here — I will pick up as soon as you answer.', 'I need one decision from you before I go on.'],
    user_controlling: ['You have the wheel. I will wait and re-read the page after.', 'Take your time — I keep every change you make.'],
    paused: ['Paused. Say the word and I continue from here.', 'Holding here until you are ready.'],
    recovering: ['That did not land as planned; re-checking the page.', 'Re-reading the screen so I do not repeat a mistake.'],
    completed: ['Done. That step is off this week\'s list.', 'Finished — the plan moved forward.'],
    stopped: ['Stopped. Nothing further was changed.'],
    failed: ['I could not finish that one. Nothing risky was retried.'],
    external: ['Stepping outside the app to check something.', 'Looking this up outside NP Sprout.'],
    searching: ['Searching the web for an up-to-date answer.'],
    screenshot_stale: ['The newest screenshot is still on its way; this one is a moment old.'],
  },
  webster: {
    queued: ['Queued behind the current edit on this page.', 'Waiting my turn so two edits never collide.'],
    preparing: ['Opening the builder and finding the right section.', 'Reading the layout before I touch anything.'],
    working: ['Editing the page — watch the pointer.', 'Updating the copy so it reads warmer and clearer.', 'Working in the visual editor on this block.'],
    waiting_for_page: ['Waiting for the editor to finish loading.', 'Giving autosave a second to settle.'],
    verifying: ['Confirming the draft saved before I move on.', 'Checking the Saved status in the builder.'],
    waiting_for_user: ['Need your okay before I change this section.', 'One question about the wording, then I continue.'],
    user_controlling: ['You are editing — I will not touch the page.', 'Go ahead; I keep everything you change.'],
    paused: ['Paused in the editor. Nothing is half-saved.', 'On hold until you resume.'],
    recovering: ['That click missed; re-reading the page layout.', 'The editor shifted — finding the section again.'],
    completed: ['Done. The draft is saved; publish when you are ready.', 'Finished the website edit.'],
    stopped: ['Stopped. The draft stays as it was.'],
    failed: ['I could not complete that edit. Nothing was published.'],
    external: ['Checking a reference site outside the app.', 'Opening an outside page to compare.'],
    searching: ['Searching the web for current SEO guidance.'],
    screenshot_stale: ['A fresh screenshot of the builder is on its way.'],
  },
  maildred: {
    queued: ['Queued — I will start this follow-up next.', 'Waiting for the current message to finish.'],
    preparing: ['Opening outreach and finding the right partner.', 'Reading the thread before I draft anything.'],
    working: ['Drafting the message — nothing sends without you.', 'Filling in the follow-up details.', 'Working through the referral list.'],
    waiting_for_page: ['Waiting for the inbox to load.', 'Giving the page a moment.'],
    verifying: ['Checking the draft saved correctly.', 'Confirming the right partner is selected.'],
    waiting_for_user: ['Ready to save — want to review the wording first?', 'Need your choice on who to contact.'],
    user_controlling: ['You are in the draft; I will wait.', 'Edit freely — I keep your version.'],
    paused: ['Paused. The draft is safe where it is.', 'Holding until you resume.'],
    recovering: ['That step did not land; re-reading the outreach page.', 'Re-checking the list before I continue.'],
    completed: ['Done. Drafts are ready for your review.', 'Finished — nothing was sent.'],
    stopped: ['Stopped. No messages were sent.'],
    failed: ['I could not finish that draft. Nothing was sent.'],
    external: ['Looking up the clinic outside the app.', 'Checking a partner\'s public page.'],
    searching: ['Searching the web for the practice\'s details.'],
    screenshot_stale: ['A newer screenshot of the outreach page is coming.'],
  },
  revi: {
    queued: ['Queued — I will handle this review next.', 'Waiting for the current reply to finish.'],
    preparing: ['Opening reviews and reading the latest ones.', 'Getting the tone right before I draft.'],
    working: ['Drafting a kind, professional reply.', 'Working through the review queue.', 'Preparing the review request.'],
    waiting_for_page: ['Waiting for the reviews page to load.', 'Letting the list refresh.'],
    verifying: ['Checking the reply saved as a draft.', 'Confirming nothing was posted.'],
    waiting_for_user: ['Want to approve this reply before I save it?', 'Need your call on the tone.'],
    user_controlling: ['You are editing the reply; I will wait.', 'Take over — I keep your wording.'],
    paused: ['Paused. No reply was posted.', 'On hold until you resume.'],
    recovering: ['That did not stick; re-reading the review page.', 'Re-checking which review is selected.'],
    completed: ['Done. Replies are drafted for your approval.', 'Finished — nothing was posted publicly.'],
    stopped: ['Stopped. No review replies were posted.'],
    failed: ['I could not finish that reply. Nothing was posted.'],
    external: ['Checking your public listing outside the app.', 'Opening the review platform to compare.'],
    searching: ['Searching the web for your latest public reviews.'],
    screenshot_stale: ['A fresh screenshot of the reviews page is on its way.'],
  },
  desi: {
    queued: ['Queued for the front desk.', 'Waiting for the current task to finish.'],
    preparing: ['Opening the schedule and reading today\'s list.', 'Getting ready at the front desk.'],
    working: ['Working through the intake details.', 'Handling the scheduling step.', 'Updating the front-desk view.'],
    waiting_for_page: ['Waiting for the schedule to load.', 'Giving the page a moment.'],
    verifying: ['Checking the change saved.', 'Confirming the slot is correct.'],
    waiting_for_user: ['Need your okay before I change this appointment.', 'One question, then I continue.'],
    user_controlling: ['You have the desk; I will wait.', 'Go ahead — I keep your changes.'],
    paused: ['Paused at the front desk.', 'Holding until you resume.'],
    recovering: ['That did not land; re-reading the schedule.', 'Re-checking the page before continuing.'],
    completed: ['Done at the front desk.', 'Finished — the schedule is updated.'],
    stopped: ['Stopped. Nothing further was changed.'],
    failed: ['I could not finish that one. Nothing was double-booked.'],
    external: ['Checking an outside page for the details.', 'Looking this up outside the app.'],
    searching: ['Searching the web for the information.'],
    screenshot_stale: ['A newer screenshot of the desk is coming.'],
  },
};

/** Deterministic pick so the same event always shows the same line (no flicker on re-render). */
export function statusDialogue(agentId: string, key: DialogueKey, seed = 0): string | undefined {
  const lines = STATUS_DIALOGUES[agentId as AiAgent['id']]?.[key];
  if (!lines?.length) return undefined;
  return lines[Math.abs(Math.floor(seed)) % lines.length];
}

export function dialogueCount(agentId: AiAgent['id']): number {
  return Object.values(STATUS_DIALOGUES[agentId] || {}).reduce((n, l) => n + (l?.length || 0), 0);
}
