import { VISION_POLICY } from './policy';
/** Shared capability inherited by the existing agent registry, not a second registry. */
export const browserVisionSkill = {
  id: 'universal-browser-vision',
  tools: ['look_at_screen', 'verify_action'] as const,
  maxScreenshots: VISION_POLICY.maxScreenshots,
  instructions: `Use DOM element indexes for ordinary reading, clicking, typing and scrolling. When an image, chart, layout or visual error cannot be understood from DOM text, call look_at_screen with question, reason, scope (viewport, full_page or element), and selector for an element. Screenshots are optional, never automatic at every step. At most ${VISION_POLICY.maxScreenshots} screenshots per task; reserve one for verification when needed. Describe visible evidence and uncertainty; do not infer hidden data. Map visual targets back to real DOM indexes; never invent an index or use arbitrary coordinates. After an important action call verify_action with an observable expectation (visible selector, exact text/value or expanded state). A model description or successful click is NOT proof of the intended outcome. Normal signed-in member screens are accessible under the member's account permissions. Authentication/payment/administrator routes and data-sensitive elements remain excluded. Do not claim ordinary member screens are protected or suggest an isolated browser as a workaround. Never try another capture method after a policy denial. Stop on authentication, payment, patient data, external navigation, sending, publishing or deleting. Ask the member to do these themselves.`,
};
export const BROWSER_EVENT_LABELS: Record<string, string> = {
  web_search: 'Searched the web', external_opened: 'Opened an outside website',
  human_action: 'Applied your browser action', screenshot_updated: 'Updated browser screenshot',
  browser_opened: 'Opened an isolated browser session', approval_requested: 'Waiting for approval of the exact action', action_executed: 'Executed the approved action; verification follows',
  paused: 'Paused at the next action boundary', resumed: 'Resuming with a fresh page inspection', waiting: 'Waiting for your answer', errored: 'Browser task could not finish',
  started: 'Started browser task', inspecting: 'Inspecting current screen', captured: 'Screenshot captured', analyzed: 'Visual inspection completed',
  identified: 'Identified an interactive element', clicking: 'Clicking a control', typed: 'Entered text', selected: 'Selected an option', scrolled: 'Scrolled the page',
  navigated: 'Navigated to an allowed page', verifying: 'Verifying action',
  user_intervention: 'You stepped in — agent yielded control', yielded: 'Agent is waiting while you work', user_resumed: 'You resumed the agent', reassessing: 'Re-inspecting the page and your changes before continuing', verified: 'Verified the expected state', failed: 'Action failed', finished: 'Finished browser task', stopped: 'Browser task stopped',
};
