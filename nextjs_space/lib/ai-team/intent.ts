// Cheap, deterministic question-vs-task classifier shared by the widget and the
// workspace. Questions go to the help-article answerer (/api/support/ask, voiced
// by the selected agent); tasks go to the agent engine (/api/ai-team/step).

const TASK_VERBS = /^(?:please\s+|can you\s+|could you\s+|would you\s+|i need you to\s+|i want you to\s+|help me\s+|let'?s\s+)?(write|draft|create|make|build|plan|prepare|generate|compose|rewrite|improve|polish|review|audit|check|look at|go through|fill|set up|setup|update|fix|suggest|recommend|list|find|outline|summarize|summarise|schedule|remind|follow up|send|post|reply to|respond to|answer)\b/i;
const QUESTION_LEAD = /^(?:how do i|how can i|how does|how to|what is|what's|what are|where (?:do|can|is|are)|why|when|is there|does|do i|can i|should i|which)\b/i;
// In-app actions the page agent can run on the member's screen are always tasks.
const ON_SCREEN = /\b(on (?:my|the|this) (?:screen|page)|on screen|for me on|click|tap|scroll|navigate|go to|open (?:my|the)|type (?:in|into)|select|toggle|turn (?:on|off)|do it)\b/i;
const ASKS_ABOUT_ME = /\b(my (?:website|site|practice|listings?|referrals?|reviews?|week|plan|bio|about|services|profile|contacts?|follow[- ]?ups?))\b/i;

export type Intent = 'question' | 'task';

export function classifyIntent(text: string): Intent {
  const t = text.trim();
  if (!t) return 'question';
  if (ON_SCREEN.test(t) || /\b(screenshot|visual (?:check|review|audit)|(?:image|chart|layout|hero|button).*(?:cut off|cropped|aligned|look)|(?:look at|see|inspect).*(?:screen|page))\b/i.test(t)) return 'task';
  if (QUESTION_LEAD.test(t) && !/\b(write|draft|plan|review my|check my)\b/i.test(t)) return 'question';
  if (TASK_VERBS.test(t)) return 'task';
  // "Who should I follow up with this week?" / "What should I focus on?" need the member's data, not help articles.
  if (/\b(should i|focus on|this week|next week|for me)\b/i.test(t) && ASKS_ABOUT_ME.test(t)) return 'task';
  if (/^(who|what) should i\b/i.test(t)) return 'task';
  return 'question';
}
