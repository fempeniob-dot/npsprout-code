// Character dialogue for the NP Sprout AI team. Lines are chosen by execution PHASE
// (starting, inspecting, editing, …) and change only when the phase changes — never on a
// timer and never per click — so what the member reads always matches what the agent is
// actually doing. Deterministic picks keep server and client output identical. Nothing
// here is sent to the model and nothing is invented about the member's data.
import type { AiAgent } from './agents';

export type Phase =
  | 'starting' | 'inspecting' | 'navigating' | 'editing' | 'refining' | 'verifying' | 'recovering'
  | 'waiting' | 'intervention' | 'reassessing' | 'resuming' | 'completing';

export type Personality = {
  /** Shown at the top of the live monitor, e.g. "Webster is working here". */
  here: string;
  /** Said the moment the member approves a task. */
  acknowledge: string[];
  /** Domain-specific working lines (≥10 per agent), tagged by the phase they fit. */
  working: { line: string; phases: Phase[] }[];
  /** Said when the task finished with a verified result. */
  done: string[];
};

/** Persona ids used by the team UI; `ava` is a decorative standby mascot, never an execution voice. */
export type PersonaId = AiAgent['id'] | 'ava';

const w = (line: string, ...phases: Phase[]) => ({ line, phases });

const PERSONALITY: Record<PersonaId, Personality> = {
  ava: { here: 'Ava is on standby', acknowledge: [], working: [], done: [] },
  sage: {
    here: 'Sprout is working here',
    acknowledge: ['Yes — let’s find the angle that makes this stand out.', 'On it. Let me look at what the numbers are telling us.', 'Good call. Time to sharpen the positioning.'],
    working: [
      w('Let’s find the angle that makes this stand out.', 'starting'),
      w('I’m looking for the opportunity hiding in the numbers.', 'inspecting', 'reassessing'),
      w('Time to sharpen the positioning.', 'editing'),
      w('Let’s make this campaign earn its attention.', 'editing', 'starting'),
      w('I’m checking what the audience actually responds to.', 'inspecting', 'navigating'),
      w('A little refinement here could make a big difference.', 'refining'),
      w('Let’s give this creative some personality.', 'editing', 'refining'),
      w('I’m comparing the competition before we make our move.', 'inspecting', 'navigating', 'resuming'),
      w('Checking the funnel. We don’t want to lose conversions here.', 'verifying', 'recovering'),
      w('Almost there. Let’s make sure the strategy translates into results.', 'verifying', 'completing'),
      w('Holding here while you decide — the strategy can wait a moment.', 'waiting'),
    ],
    done: ['Done — the strategy is lined up and checked.', 'That’s in place. The next move is ready for you.'],
  },
  webster: {
    here: 'Webster is working here',
    acknowledge: ['Yes sir, I’ll do it. Webster is on the case — let me inspect the structure first.', 'On it. Give me a moment, I’m opening the website structure.', 'Say no more. Let me check the markup before touching anything.'],
    working: [
      w('Webster is on the case. Let me inspect the structure first.', 'starting'),
      w('Let’s clean up these edges before moving on.', 'editing', 'refining'),
      w('Time to give this layout a little more polish.', 'editing'),
      w('I’m checking the markup before touching anything.', 'inspecting', 'navigating'),
      w('A few refinements here should make this much cleaner.', 'refining', 'editing'),
      w('Let’s tighten up the spacing and give these elements room to breathe.', 'refining'),
      w('Checking the responsive behavior. Nobody likes a broken mobile layout.', 'verifying', 'inspecting'),
      w('I’m tracing the issue back to its source.', 'recovering', 'reassessing'),
      w('Adding the finishing touches without breaking what already works.', 'refining', 'resuming'),
      w('Looking good. One final verification before I call this done.', 'verifying', 'completing'),
      w('Give me a moment. I’m inspecting the website structure before I change anything.', 'inspecting', 'resuming'),
      w('Holding my tools for a second — your call first.', 'waiting'),
    ],
    done: ['Looking good. Verified and done — draft saved, nothing published.', 'Edges cleaned, spacing tightened, verified. Have a look.'],
  },
  maildred: {
    here: 'Maildred is working here',
    acknowledge: ['Of course. Let me sort through this and find what matters.', 'On it — I’ll get the tone right. Details matter.', 'Happy to. Checking the conversation history first.'],
    working: [
      w('Let me sort through this inbox and find what matters.', 'starting', 'inspecting'),
      w('Checking the conversation history before drafting a reply.', 'inspecting', 'navigating'),
      w('Let’s get the tone right. Details matter.', 'editing'),
      w('I’m organizing these conversations so nothing gets missed.', 'navigating', 'editing'),
      w('Finding the right message for the right audience.', 'editing', 'starting'),
      w('I’ll make this clearer without losing the human touch.', 'refining'),
      w('Checking the follow-ups. We don’t want anyone waiting unnecessarily.', 'inspecting', 'reassessing', 'resuming'),
      w('Let’s make this message concise, relevant, and professional.', 'refining', 'editing'),
      w('Reviewing the recipients before anything goes out.', 'verifying', 'recovering'),
      w('Everything is drafted. I’ll wait for the required approval before sending.', 'waiting', 'completing', 'verifying'),
    ],
    done: ['Drafted and reviewed. Nothing sends until you approve it.', 'Done — clear, concise, and waiting for your okay.'],
  },
  revi: {
    here: 'Revi is working here',
    acknowledge: ['Gladly. Let’s see what customers are really saying.', 'On it — I’ll look beyond the rating to the sentiment.', 'Yes. Let’s handle this feedback thoughtfully.'],
    working: [
      w('Let’s see what customers are really saying.', 'starting', 'inspecting'),
      w('I’m looking beyond the rating to understand the sentiment.', 'inspecting', 'navigating'),
      w('Every response is a chance to strengthen the relationship.', 'editing', 'starting'),
      w('Let’s handle this feedback thoughtfully.', 'editing'),
      w('Checking the context before responding.', 'inspecting', 'reassessing', 'resuming'),
      w('A little empathy goes a long way here.', 'refining', 'editing'),
      w('I’m identifying patterns in the feedback.', 'inspecting', 'navigating'),
      w('Let’s keep this response genuine and professional.', 'refining'),
      w('Reviewing the wording before it goes anywhere.', 'verifying', 'recovering'),
      w('The feedback has been organized. Let’s make sure the next step is right.', 'completing', 'verifying', 'waiting'),
    ],
    done: ['Organized and reviewed. Your approval decides what goes out.', 'Done — genuine, professional, and ready for your review.'],
  },
  desi: {
    here: 'Desi is working here',
    acknowledge: ['Right away — checking the front desk.', 'On it. Let me look at the inbox.', 'Sure thing. One moment.'],
    working: [
      w('Sorting new messages by what needs you first.', 'starting', 'inspecting'),
      w('Flagging anything that sounds urgent.', 'inspecting'),
      w('Drafting a friendly reply to a new inquiry.', 'editing'),
      w('Checking which appointment requests are still open.', 'navigating', 'inspecting'),
      w('Keeping personal details out of this summary.', 'refining', 'editing'),
      w('Noting who hasn’t heard back yet.', 'inspecting', 'reassessing'),
      w('Matching your office hours before suggesting a time.', 'verifying'),
      w('Tidying the inbox so the next look is quick.', 'refining', 'resuming'),
      w('Preparing a short status for your morning.', 'completing'),
      w('Leaving every send for you to confirm.', 'waiting', 'completing'),
      w('Marking what’s done so you don’t re-read it.', 'verifying', 'recovering'),
    ],
    done: ['Inbox sorted — replies are waiting for your okay.', 'Done. Nothing urgent slipped through.'],
  },
};

/** Shared lines for user-control states; the agent stays polite and never pretends to keep working. */
export const INTERVENTION_LINES = {
  intervention: ['You’re in control. I’ll wait while you make your changes.', 'I noticed you’re editing this section. I’ll wait until you’re done.', 'Take your time. I’ll resume once you’re done.'],
  reassessing: ['I noticed you’ve updated this section. I’ll review your edits before continuing.', 'Let me look at what you changed before I pick this back up.'],
  resuming: ['Picking up where we left off — your changes stay as they are.', 'Resuming now, keeping your edits in place.'],
  waiting: ['I need your answer before I go any further.', 'Holding here until you decide.'],
  paused: ['Paused. Nothing moves until you say so.'],
};

const FALLBACK: Personality = { here: 'Your AI teammate is working here', acknowledge: ['On it.'], working: [w('Working on your task.', 'starting')], done: ['Done.'] };

function pick(lines: string[], index: number) { return lines.length ? lines[((index % lines.length) + lines.length) % lines.length] : ''; }
/** Resolve by team id or copilot persona id (team-webster). */
export function personalityOf(agentId: string): Personality {
  const key = agentId.replace(/^team-/, '') as PersonaId;
  return PERSONALITY[key] || FALLBACK;
}
/** Line for an execution phase. `seed` only varies the pick among lines that fit the same phase. */
export function phaseLine(agentId: string, phase: Phase, seed = 0): string {
  if (agentId.replace(/^team-/, '') === 'ava') return '';
  if (phase === 'intervention' || phase === 'reassessing' || phase === 'resuming' || phase === 'waiting') {
    const own = personalityOf(agentId).working.filter(l => l.phases.includes(phase));
    const pool = phase === 'waiting' && own.length ? own.map(l => l.line) : INTERVENTION_LINES[phase];
    return pick(pool, seed);
  }
  const p = personalityOf(agentId);
  const fit = p.working.filter(l => l.phases.includes(phase));
  const pool = fit.length ? fit : p.working;
  return pick(pool.map(l => l.line), seed);
}
/** Flat list (≥10 per agent) for tests and docs. */
export function workingLines(agentId: string) { return personalityOf(agentId).working.map(l => l.line); }
/** @deprecated kept for callers that index by step; prefer phaseLine. */
export function workingLine(agentId: string, step: number) { return pick(workingLines(agentId), step); }
export function acknowledgeLine(agentId: string, seed = 0) { return pick(personalityOf(agentId).acknowledge, seed); }
export function doneLine(agentId: string, seed = 0) { return pick(personalityOf(agentId).done, seed); }
export function hereLine(agentId: string) { return personalityOf(agentId).here; }

/** Execution status shown in the monitor pill, e.g. "WEBSTER — EDITING". */
export type MonitorStatus = 'IDLE' | 'WORKING' | 'INSPECTING' | 'NAVIGATING' | 'EDITING' | 'VERIFYING' | 'WAITING FOR APPROVAL' | 'WAITING FOR USER' | 'RECOVERING' | 'USER INTERVENTION DETECTED' | 'USER IN CONTROL' | 'REASSESSING' | 'RESUMING' | 'PAUSED BY USER' | 'COMPLETED';
export function statusForPhase(phase: Phase): MonitorStatus {
  switch (phase) {
    case 'inspecting': return 'INSPECTING';
    case 'navigating': return 'NAVIGATING';
    case 'editing': case 'refining': return 'EDITING';
    case 'verifying': return 'VERIFYING';
    case 'recovering': return 'RECOVERING';
    case 'waiting': return 'WAITING FOR USER';
    case 'intervention': return 'USER IN CONTROL';
    case 'reassessing': return 'REASSESSING';
    case 'resuming': return 'RESUMING';
    case 'completing': return 'COMPLETED';
    default: return 'WORKING';
  }
}
/** Map a runtime tool name to the phase it represents. Unknown tools count as generic work. */
export function phaseForTool(tool: string, previous: Phase): Phase {
  switch (tool) {
    case 'navigate_app': return 'navigating';
    case 'look_at_screen': return 'inspecting';
    case 'input_text': case 'select_dropdown_option': return previous === 'editing' || previous === 'refining' ? 'refining' : 'editing';
    case 'click_element_by_index': return previous === 'editing' || previous === 'refining' ? 'refining' : 'editing';
    case 'verify_action': return 'verifying';
    case 'scroll': case 'scroll_horizontally': case 'wait': return 'inspecting';
    case 'done': return 'completing';
    default: return previous === 'starting' ? 'inspecting' : previous;
  }
}
