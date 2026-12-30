import { DESIGN_STYLES } from '@/lib/visual-builder/design-styles';
import type { StartFacts } from './facts';

/** Without a reason to prefer one, the looks keep this order. */
const ORDER = ['open-water', 'city-grid', 'quiet-page', 'living-green', 'first-light', 'cut-paper', 'soft-stone', 'full-bloom', 'fresh-citrus'];
export const LOOKS = [...ORDER.filter(id => DESIGN_STYLES.some(style => style.id === id)), ...DESIGN_STYLES.map(style => style.id).filter(id => !ORDER.includes(id))];

/**
 * Which looks fit this practice, from who it sees and what it treats. Never from the member's own age,
 * family or health. The reasons are the ones in the "fits" line of each look, and nothing else.
 */
function points(facts: StartFacts): Record<string, number> {
  const young = facts.ages.some(age => /child|teen/i.test(age)), grown = facts.ages.some(age => /adult/i.test(age)), older = facts.ages.length > 0 && facts.ages.every(age => /older/i.test(age));
  const treats = (pattern: RegExp) => [...facts.services, ...facts.groups].some(item => pattern.test(item));
  return {
    'open-water': (treats(/anxiety/i) ? 2 : 0) + (grown && !young ? 1 : 0),
    'city-grid': (treats(/adhd/i) ? 2 : 0) + (facts.video && !facts.office ? 1 : 0) + (treats(/college|first responder/i) ? 1 : 0),
    'quiet-page': (older ? 3 : 0) + (!facts.plans.length && facts.payment.some(item => /self|private/i.test(item)) ? 3 : 0),
    'living-green': (young && grown ? 3 : 0) + (treats(/holistic|integrative|famil/i) ? 3 : 0),
    'first-light': (treats(/depress/i) ? 1 : 0) + (treats(/sleep|insomnia/i) ? 2 : 0) + (treats(/perinatal|postpartum/i) ? 1 : 0),
    'cut-paper': young ? (grown ? 1 : 5) : 0,
    'soft-stone': treats(/skin|hormon|menopaus|midlife|aesthetic/i) ? 5 : 0,
    'full-bloom': (treats(/women|pregnan/i) ? 4 : 0) + (treats(/perinatal|postpartum/i) ? 2 : 0),
    'fresh-citrus': treats(/primary care|weight|wellness|nutrition/i) ? 5 : 0,
  };
}

/** Best first. `fits` only when one look has clear reasons and more of them than any other. */
export function rankLooks(facts: StartFacts): { looks: string[]; fits: boolean } {
  const score = points(facts), looks = [...LOOKS].sort((a, b) => (score[b] || 0) - (score[a] || 0) || LOOKS.indexOf(a) - LOOKS.indexOf(b));
  return { looks, fits: (score[looks[0]] || 0) >= 3 && (score[looks[0]] || 0) > (score[looks[1]] || 0) };
}
