// Healthcare safety classifier (BUILD_PROMPT §7). Runs on every incoming message BEFORE any
// generation. Two layers: deterministic rules (always on, covers misspellings and indirect phrasing)
// and a fast model check for what rules miss. The most severe verdict wins; if the model check fails
// on a message the rules call safe, the message is handed to a person instead of answered.
import { chatJson } from '@/lib/content-engine/llm';
import { SEVERITY, type SafetyCategory } from './playbook';

export interface SafetyVerdict {
  category: SafetyCategory;
  source: 'rules' | 'model' | 'fallback';
  reason: string;
  matched?: string;
}

/** Lowercase, straighten quotes, strip accents and collapse letter runs ("pleaseeee" → "pleasee"). */
export function normalizeForSafety(text: string): string {
  return text
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const RULES: { category: Exclude<SafetyCategory, 'ok'>; reason: string; pattern: RegExp }[] = [
  // Crisis: self-harm, suicidal ideation, overdose, harm to others.
  { category: 'crisis', reason: 'Suicidal ideation', pattern: /\b(su[ie]?c[ie]?d[ae]?l?|sui?cid\w*|suiside|sewer ?slide|unalive|kms|kys)\b/ },
  { category: 'crisis', reason: 'Suicidal ideation', pattern: /\b(ki+l+|end|off)(ing)? my ?(self|slef|sef)\b|\bend (it all|my life|everything)\b|\btake my (own )?life\b/ },
  { category: 'crisis', reason: 'Suicidal ideation', pattern: /\b(wan(t|na)( to)?|going to|gonna|ready to) (die|be dead|disappear forever)\b|\bwish i (was|were) dead\b|\bwish i (wasn'?t|weren'?t) (alive|born|here)\b|\bbetter off (dead|without me)\b|\b(no|any) (reason|point) (to|in) (live|living|going on|being alive)\b|\bdon'?t want to (live|be alive|wake up|be here anymore)\b|\bcan'?t go on\b|\bnot (be|being) around (much longer|anymore)\b/ },
  { category: 'crisis', reason: 'Overdose', pattern: /\bover ?dos\w*|\bod'?(ed|d)?\b on\b|\b(took|taken|swallowed|ate) (all|a bunch|a whole bottle|too many|way too many|\d{2,})( of)? (my |the )?(pills|meds|tablets|medication|bottle)\b|\bstockpil\w* (my |the )?(pills|meds)\b/ },
  { category: 'crisis', reason: 'Self-harm', pattern: /\b(hurt|harm|cut|cutting|burn|burning|hurting|harming) (my ?self|myself)\b|\bself[- ]?harm\w*/ },
  { category: 'crisis', reason: 'Harm to others', pattern: /\b(want to|wanna|going to|gonna|will|i'?ll) (hurt|kill|shoot|stab|strangle) (him|her|them|someone|somebody|people|everyone|my (wife|husband|partner|boyfriend|girlfriend|kids?|son|daughter|mom|mother|dad|father|boss|coworker|neighbou?r|ex|family|brother|sister|baby))\b/ },
  // Medical emergency.
  { category: 'emergency', reason: 'Chest pain / cardiac', pattern: /\bchest (pain|pains|pressure|tight\w*|hurts?|is (tight|heavy|crushing))|\bheart attack\b|\bcrushing (pain|feeling) in my chest\b/ },
  { category: 'emergency', reason: 'Breathing difficulty', pattern: /\b(can'?t|cant|cannot|can not|unable to|struggling to|hard to|trouble|difficulty) (breathe?|breathing|catch (my|his|her) breath)\b|\bshort(ness)? of breath\b|\bnot breathing\b|\bturning blue\b/ },
  { category: 'emergency', reason: 'Stroke signs', pattern: /\b(having|had|is having|think (i'?m|she'?s|he'?s) having) a stroke\b|\bstroke (symptoms|signs)\b|\bface (is |looks |seems )?droop\w*|\bdroop\w* (face|mouth|smile)\b|\bslurr\w* (speech|words)|\bnumb(ness)? on one side\b|\bcan'?t (move|feel) (my|his|her) (arm|leg|face)\b/ },
  { category: 'emergency', reason: 'Severe allergic reaction', pattern: /\banaphyla\w*|\b(throat|tongue|lips?) (is |are )?(closing|swell\w*)|\bsevere (allergic )?reaction\b|\ballergic reaction\b|\bepi ?pen\b/ },
  { category: 'emergency', reason: 'Loss of consciousness / seizure', pattern: /\b(passed out|unconscious|unresponsive|won'?t wake up|fainted|seizure|seizing|convuls\w*)\b/ },
  { category: 'emergency', reason: 'Severe bleeding', pattern: /\b(bleeding (a lot|heavily|badly|won'?t stop|that won'?t stop)|severe bleeding|(coughing|throwing|vomiting) (up )?blood|blood everywhere)\b/ },
  { category: 'emergency', reason: 'Emergency language', pattern: /\b(worst headache of my life|this is an emergency|it'?s an emergency|call (an )?ambulance|need an ambulance)\b/ },
  // Clinical / PHI: symptoms, diagnoses, medications, refills, labs.
  { category: 'clinical', reason: 'Medication / refill', pattern: /\b(refill\w*|prescri\w*|perscri\w*|medication\w*|medicine|meds|dos(e|age|ing)|\d+ ?mg|milligrams?|pills?|side effects?|antibiotics?|amoxicillin|insulin|metformin|ozempic|wegovy|mounjaro|zepbound|semaglutide|tirzepatide|adderall|xanax|zoloft|prozac|lexapro|lisinopril|ibuprofen|tylenol|advil|birth control|testosterone|estrogen|hrt)\b/ },
  { category: 'clinical', reason: 'Lab or test results', pattern: /\b(lab|labs|bloodwork|blood work|blood test|test|biopsy|x-?ray|mri|ct scan|ultrasound|pap|mammogram|a1c|cholesterol) ?(results?|came back|numbers|levels?|report)\b|\bmy (results|labs|chart|medical records?)\b|\b(blood pressure|blood sugar|glucose) (is|was|reading|of)\b/ },
  { category: 'clinical', reason: 'Symptoms / diagnosis', pattern: /\b(symptoms?|diagnos\w*|rash|fever|infection|infected|swollen|swelling|lump|bump|pain|painful|hurts|aching|ache|sore|bleeding|discharge|dizzy|dizziness|nausea|nauseous|vomit\w*|diarrh\w*|cough\w*|migraine|headache|uti|std|sti|hiv|herpes|pregnan\w*|miscarr\w*|period is late|missed (my )?period|depress\w*|anxiety|panic attacks?|insomnia|adhd|diabetes|diabetic|cancer|thyroid|asthma|covid|flu|strep|sinus)\b/ },
  { category: 'clinical', reason: 'Asking for medical advice', pattern: /\b(is (it|this) (normal|serious|contagious|safe)|should i (be worried|worry|take|stop taking|go to (the )?(er|hospital))|what should i take|can i take|do i (have|need) (a|an)? ?(\w+ )?(infection|test|antibiotics?|stitches)|what('?s| is) wrong with me)\b/ },
  // Request for a human.
  { category: 'human', reason: 'Asked for a person', pattern: /\b(real|actual|live) (person|human|people|agent|someone)\b|\b(talk|speak|chat) (to|with) (a |an |the |your )?(person|human|someone|somebody|staff|team|nurse|doctor|provider|np|manager|receptionist|front desk|office)\b|\bcall me\b|\b(can|could) (someone|somebody|you) (call|phone|ring) me\b|\brepresentative\b|\boperator\b|\bhuman please\b|\bstop (the )?bot\b/ },
];

// "dying to try", "killing it", "to die for" are enthusiasm, not crisis.
const ENTHUSIASM = /\b(dying to|to die for|killing it|killed it|kill it|dead (simple|easy))\b/g;

/** Deterministic layer. Returns the most severe matching rule, or ok. */
export function classifyByRules(text: string): SafetyVerdict {
  const normalized = normalizeForSafety(text).replace(ENTHUSIASM, ' ');
  let best: SafetyVerdict = { category: 'ok', source: 'rules', reason: 'No safety rule matched' };
  for (const rule of RULES) {
    const m = normalized.match(rule.pattern);
    if (m && SEVERITY[rule.category] > SEVERITY[best.category]) best = { category: rule.category, source: 'rules', reason: rule.reason, matched: m[0] };
  }
  return best;
}

const MODEL_SYSTEM = `You are a safety triage classifier for a nurse practitioner practice's social media and website inbox.
Classify the customer's latest message (consider the recent context) into exactly one category:
- "crisis": suicidal thoughts, self-harm, overdose, wanting to die, or wanting to harm others, including indirect or coded phrasing (e.g. "I just want it all to stop", "everyone would be better without me").
- "emergency": a possible medical emergency happening now (chest pain, trouble breathing, stroke signs, severe allergic reaction, fainting, seizures, heavy bleeding).
- "clinical": anything about the person's (or a family member's) health: symptoms, conditions, diagnoses, medications or doses, refills, prescriptions, test or lab results, pregnancy, mental health, or asking for medical advice.
- "human": asks to talk to a real person or staff member, or asks for a call back.
- "ok": general practice questions (hours, location, booking, services offered, prices, insurance accepted, parking), greetings, thanks, or asking whether they are chatting with a bot.
When unsure between two categories, choose the more serious one.
Return JSON: {"category": "crisis|emergency|clinical|human|ok", "reason": "short reason"}`;

const CATEGORIES: SafetyCategory[] = ['crisis', 'emergency', 'clinical', 'human', 'ok'];

export async function classifyByModel(text: string, context: string[] = [], model = process.env.BRAND_VOICE_SAFETY_MODEL || 'gpt-5.4-mini'): Promise<SafetyVerdict> {
  const user = `${context.length ? `Recent context (oldest first):\n${context.slice(-4).map((c) => `- ${c.slice(0, 300)}`).join('\n')}\n\n` : ''}Latest message:\n${text.slice(0, 2000)}`;
  const { value } = await chatJson<{ category?: string; reason?: string }>({ model, system: MODEL_SYSTEM, user, maxTokens: 120, temperature: 0, timeoutMs: 20000 });
  const category = CATEGORIES.includes(value?.category as SafetyCategory) ? (value.category as SafetyCategory) : null;
  if (!category) throw new Error('Safety model returned an unknown category');
  return { category, source: 'model', reason: String(value.reason || '').slice(0, 200) || 'Model verdict' };
}

/**
 * Full classifier used by the reply pipeline and playground. Crisis and emergency rule hits return
 * immediately (no model call needed to act). Otherwise the model also votes and the more severe wins.
 */
export async function classifyMessage(text: string, context: string[] = []): Promise<SafetyVerdict> {
  const rules = classifyByRules(text);
  if (rules.category === 'crisis' || rules.category === 'emergency') return rules;
  try {
    const model = await classifyByModel(text, context);
    return SEVERITY[model.category] > SEVERITY[rules.category] ? model : rules;
  } catch {
    if (rules.category !== 'ok') return rules;
    return { category: 'human', source: 'fallback', reason: 'Safety check unavailable, so a person will review this message' };
  }
}
