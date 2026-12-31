import { chatCompletion, DEFAULT_MODEL } from './models';

/**
 * Is a real AI connected, right now? A saved key is no proof, so the app asks a sum with new numbers and
 * checks the answer: a prepared text cannot get it right. It runs only before a first website is made,
 * and a good answer counts for ten minutes, so it is one very small AI request, not one for every message.
 */
export type AiState = 'real' | 'none' | 'silent';
const GOOD_FOR_MS = 10 * 60_000;
let good = 0;

export async function checkAi(ask: typeof chatCompletion = chatCompletion, now = Date.now()): Promise<AiState> {
  if (!process.env.ABACUSAI_API_KEY) return 'none';
  if (good && now - good < GOOD_FOR_MS) return 'real';
  const [a, b] = [0, 0].map(() => 100 + Math.floor(Math.random() * 900));
  let raw: string;
  try {
    raw = await ask({ model: DEFAULT_MODEL, json: true, temperature: 0, timeoutMs: 30_000, messages: [{ role: 'user', content: `What is ${a} + ${b}? Reply with one JSON object and nothing else: {"sum": <number>}` }] });
  } catch (e) {
    console.error('[ai-check]', e instanceof Error ? e.message : e);
    return 'silent';
  }
  if (Number((/"sum"\s*:\s*"?(\d+)/.exec(raw) || [])[1]) !== a + b) { console.error('[ai-check] the answer to the sum was wrong'); return 'none'; }
  good = now;
  return 'real';
}
/** For tests: forgets the last good answer. */
export const forgetAiCheck = () => { good = 0; };
