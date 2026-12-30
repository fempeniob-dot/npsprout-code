/**
 * What the app itself knows about a request for a website, so that making one never depends on the AI
 * choosing the right tool, and "created" is never said about a website that is not saved.
 * Everything here only reads words. `step.ts` and `engine.ts` act on it.
 */
const MAKE = '(?:make|create|cerate|creat|craete|build|design|generate|start|launch|write|do|set\\s?up|put together)';
const SITE = '(?:web\\s?site|webpage|web page|site)';
/** Words that may stand between the verb and "website". "Section", "page" or "for" there mean something else. */
const BETWEEN = '(?:(?:me|us|my|our|a|an|the|y|this|new|own|whole|full|complete|entire|first|real|simple|basic|nice|calm|modern|clean|warm|professional|beautiful|good|great|brand[\\s-]new|one[\\s-]page|practice|private|clinic|business|medical|telehealth|psychiatry|psychiatric|therapy|and|practice\'s),?\\s+){0,8}';
/** "A light blue website": after "a", any describing words. A joining word such as "for" or "on" starts something else. */
const DESCRIBED = "an?\\s+(?:(?!(?:for|about|on|in|to|of|from|with|that|which|at|and my|my|our|the|your)\\b)[\\w'#-]+,?\\s+){0,6}";
const ASKED = new RegExp(`\\b${MAKE}\\s+(?:${BETWEEN}|(?:(?:me|us)\\s+)?${DESCRIBED})${SITE}\\b([^.!?\\n]*)`, 'i');
const NEEDS = new RegExp(`\\b(?:i|we)(?:\\s+(?:need|want)|'?d like|\\s+would like)\\s+(?:to have\\s+)?(?:a|an|my own|our own)\\s+${BETWEEN}${SITE}\\b([^.!?\\n]*)`, 'i');
/** "Make my website warmer" changes a website. "Make my website for telehealth" makes one. */
const CHANGES_IT = /^\s*(?:'s\b|(?:look|sound|feel|say|show|work|load|live|public|private|offline|more|less|better|faster|bigger|smaller|visible|address|name|title|header|footer|menu|copy|text|content|colou?rs?|photos?|pictures?|logo|post|report|check(?:list|up)?|plan|audit|\w+er)\b)/i;
/** After "make my website" any other word describes a change: "light blue", "all green", "a bit softer". */
const MAKE_MINE = /^make\s+(?!.*\b(?:me|a|an|new)\b).*\b(?:my|our|the)\b/i;
const STILL_MAKES_IT = /^\s*(?:$|[,;:(-]|(?:for|with|from|that|which|so|please|now|right now|today|using|based|and|about|again|as soon)\b)/i;
const ONLY_A_QUESTION = /^\s*(?:(?:hi|hey|hello)[\s,]+)?(?:how|what|why|when|where|who|which|should|does|do i|did|can i|is|are|was)\b/i;
const NOT_NOW = /\b(?:don'?t|do not|never|stop|not yet|without)\b[^.!?\n]{0,30}$/i;

/** True when the member asks for a website to be made, not for a change to one or an explanation. */
export function asksForWebsite(words: string): boolean {
  return words.split(/(?<=[.!?])\s+|\n+/).some((line) => {
    if (ONLY_A_QUESTION.test(line)) return false;
    const found = ASKED.exec(line) || NEEDS.exec(line);
    if (!found) return false;
    const rest = found[1], start = found[0].slice(0, found[0].length - rest.length);
    if (MAKE_MINE.test(start) && !STILL_MAKES_IT.test(rest)) return false;
    return !CHANGES_IT.test(rest) && !NOT_NOW.test(line.slice(0, found.index));
  });
}

export const REBUILD = {
  ask: 'You already have a website draft. Do you want me to rebuild it? The pages in your draft would change. Visitors see nothing new until you put it live, and you can go back with Earlier versions.',
  yes: 'Yes, rebuild it', no: 'No, keep my draft',
} as const;

const THING = '(?:web\\s?site|site|draft|web ?pages?)';
const MADE = '(?:created|made|built|saved|generated|designed|set up|put together|finished|completed)';
const CLAIMS = [
  new RegExp(`\\b${THING}\\b[^.!?\\n]{0,60}\\b(?:is|are|was|were|has been|have been)\\s+(?:now\\s+|all\\s+|already\\s+)?(?:ready|done|live|in your draft|in my website|${MADE})\\b`, 'i'),
  new RegExp(`\\b${THING}'s\\s+(?:first draft\\s+is\\s+)?(?:now\\s+|all\\s+)?(?:ready|done|live|${MADE})\\b`, 'i'),
  new RegExp(`\\b(?:i|we)(?:'ve|\\s+have)?\\s+(?:just\\s+|now\\s+|already\\s+)?${MADE}\\b[^.!?\\n]{0,60}\\b${THING}\\b`, 'i'),
  new RegExp(`^\\s*(?:all\\s+)?${MADE}\\b[^.!?\\n]{0,60}\\b${THING}\\b`, 'i'),
  new RegExp(`\\bhere(?:'s| is)\\s+(?:your|the)\\s+(?:new\\s+|first\\s+|finished\\s+)?(?:\\w+\\s+)?${THING}\\b`, 'i'),
];
const NOT_A_CLAIM = /\b(?:not|never|no|nothing|cannot|once|when|after|until|before|if|will|would|could)\b|n't\b/i;
/** True when a sentence says a website or draft exists. The caller checks whether one is saved. */
export const saysWebsiteExists = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).some((line) => !NOT_A_CLAIM.test(line) && CLAIMS.some((claim) => claim.test(line)));

const PAGE_NAMES = /^[\s#*_>-]*(?:home(?:\s?page)?|hero|header|about(?: me| us)?|services?|contact(?: me| us)?|faqs?|testimonials|footer|navigation|call to action)[\s*_:]*$/i;
/** A page, or its code, written out in the chat instead of being saved. */
export function looksLikePage(text: string): boolean {
  if (/<!doctype|<\/?(?:html|head|body)\b|```\s*(?:html|css|jsx|tsx)\b/i.test(text)) return true;
  if ((text.match(/<\/?(?:div|section|h[1-6]|p|ul|li|nav|header|footer|main|style|a|img|button)\b[^>]*>/gi) || []).length >= 3) return true;
  const lines = text.split('\n');
  return lines.filter((line) => /^\s*#{1,4}\s+\S/.test(line)).length >= 3 || lines.filter((line) => PAGE_NAMES.test(line)).length >= 3;
}

/** What the member reads when the AI still got it wrong after being told. Every line is true as it stands. */
export const HONEST = {
  notMade: 'Your website is not made yet. Ask me again to make it.',
  failed: 'Your website was not made. Something went wrong, and nothing was saved.',
  noAi: 'I cannot make a website here, because no working AI is connected to this app. Nothing was saved.',
  aiSilent: 'The AI is not answering right now, so I did not make your website. Nothing was saved. Try again in a few minutes.',
  pageSaved: 'Your website draft is saved. Open it to see the pages. Visitors do not see it yet.',
  pageNotSaved: 'I put pages in your website, not in this chat. Your website did not change. Tell me what you want on your website, and I will put it in your draft.',
} as const;
