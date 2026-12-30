import type { StartAnswer, StartChoice, StartQuestion } from '@/lib/website-workspace/contract';
import type { StartFacts } from './facts';

/**
 * At most three short questions, and only about what the Practice Information cannot say: how the website
 * should sound and work. A ready answer is offered only when it can be carried out for this practice.
 */
export type Button = 'booking' | 'call' | 'email' | 'contact';
export type Wishes = { voice: string; button: Button; each: boolean; goal: string };

const VOICES: Record<string, string> = { calm: 'Calm and plain', warm: 'Warm and friendly', direct: 'Short and direct' };
export const VOICE_QUESTION = 'voice', BUTTON_QUESTION = 'button', SERVICES_QUESTION = 'services';

export function questionsFor(facts: StartFacts): StartQuestion[] {
  const buttons = [
    ...(facts.booking ? [{ id: 'booking', label: 'Open my booking page' }] : []),
    ...(facts.phone ? [{ id: 'call', label: 'Call my office' }] : []),
    { id: 'contact', label: 'Open my contact page' },
  ];
  return [
    { id: VOICE_QUESTION, ask: 'How should your website sound?', options: Object.entries(VOICES).map(([id, label]) => ({ id, label })) },
    ...(buttons.length > 1 ? [{ id: BUTTON_QUESTION, ask: 'What should the main button do?', options: buttons }] : []),
    ...(facts.services.length > 1 ? [{ id: SERVICES_QUESTION, ask: 'How should your services be shown?', options: [{ id: 'each', label: 'One page for each service' }, { id: 'one', label: 'All on one page' }] }] : []),
  ];
}

/** The best button this practice has: people can use it right away. */
const bestButton = (facts: StartFacts): Button => (facts.booking ? 'booking' : facts.phone ? 'call' : facts.email ? 'email' : 'contact');
/** A typed wish for the button. One that this practice has no address or number for becomes the best it does have. */
function typedButton(text: string, facts: StartFacts): Button {
  if (/\b(e-?mail|write|message me)\b/i.test(text) && facts.email) return 'email';
  if (/\b(call|phone|ring|dial)\b/i.test(text) && facts.phone) return 'call';
  if (/\b(book|booking|appointment|schedule|calendar|visit)\b/i.test(text) && facts.booking) return 'booking';
  if (/\b(contact|form|reach|touch)\b/i.test(text)) return 'contact';
  return bestButton(facts);
}

/** The answers as decisions. A skipped question gets the recommended answer, and is not asked again. */
export function wishesOf(facts: StartFacts, choice: StartChoice): Wishes {
  const answer = (id: string): StartAnswer | undefined => choice.answers.find(item => item.id === id);
  const voice = answer(VOICE_QUESTION), button = answer(BUTTON_QUESTION), services = answer(SERVICES_QUESTION), possible = questionsFor(facts).find(item => item.id === BUTTON_QUESTION)?.options.map(item => item.id) || [];
  return {
    voice: voice?.text?.trim() || VOICES[voice?.option || ''] || VOICES.calm,
    button: button?.text?.trim() ? typedButton(button.text, facts) : possible.includes(button?.option || '') ? button!.option as Button : bestButton(facts),
    each: facts.services.length > 1 && (services?.text?.trim() ? /\b(each|separate|own|every)\b/i.test(services.text) || !/\b(one|all|single|together|same)\b/i.test(services.text) : services?.option !== 'one'),
    goal: choice.goal?.trim() || '',
  };
}
