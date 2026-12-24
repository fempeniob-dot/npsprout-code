// NPSprout unit tests — run with: yarn tsx scripts/npsprout-tests.ts
// Covers the compliance guardrail (10 risky review samples), article checklist,
// and rank-delta math. No external services; pure logic.

import { checkReviewReply, checkArticle } from '../lib/npsprout/compliance';
import { rankDelta, shareOfTop3 } from '../lib/npsprout/rank';

let passed = 0;
let failed = 0;
function assert(name: string, cond: boolean) {
  if (cond) { passed++; console.log(`  \u2713 ${name}`); }
  else { failed++; console.error(`  \u2717 ${name}`); }
}

console.log('\nReview-reply guardrail — 10 risky samples (all must be BLOCKED):');
const risky = [
  'Thank you for trusting us with your ADHD treatment, we are glad you feel better!',
  'It was great seeing you during your visit last week.',
  'We appreciate you as our patient and hope your anxiety has improved.',
  'Thanks for letting us manage your medication, see you at your next appointment.',
  'So glad your depression is responding to the new prescription you got here.',
  'We loved treating you and diagnosing your condition so quickly.',
  'Your therapy session results were excellent, thank you for the kind words!',
  'Thanks for being my patient these past two years.',
  'Glad the Ozempic we prescribed you is working so well.',
  'We remember when you came in for your evaluation — thank you!',
];
risky.forEach((r, i) => {
  const res = checkReviewReply(r);
  assert(`risky[${i + 1}] blocked`, res.pass === false && res.flags.some((f) => f.severity === 'block'));
});

console.log('\nReview-reply guardrail — safe replies (must PASS):');
const safe = [
  'Thank you so much for your kind words. We truly appreciate you taking the time to share your feedback!',
  'Thank you for your feedback. We\u2019d love to talk with you directly — please call our office at (813) 555-0100.',
  'We appreciate your review and are always here if you need anything. Thank you!',
];
safe.forEach((r, i) => {
  const res = checkReviewReply(r);
  assert(`safe[${i + 1}] passes`, res.pass === true);
});

console.log('\nReview-reply guardrail — length warning:');
const longReply = 'Thank you so much. We really appreciate it. Your kind words mean a lot. We are always here. Please reach out anytime. Have a wonderful day.';
assert('long reply warns but still passes', checkReviewReply(longReply).flags.some((f) => f.code === 'too_long'));

console.log('\nArticle compliance checklist:');
assert('missing byline/disclaimer/citations blocks', checkArticle({ body: 'hello', hasByline: false, hasDisclaimer: false, citationCount: 0 }).pass === false);
assert('guarantee word blocks', checkArticle({ body: 'This treatment is a guaranteed cure.', hasByline: true, hasDisclaimer: true, citationCount: 3 }).pass === false);
assert('testimonial blocks', checkArticle({ body: 'One patient said it changed her life.', hasByline: true, hasDisclaimer: true, citationCount: 3 }).pass === false);
assert('weight-loss warns', checkArticle({ body: 'We discuss weight loss options including semaglutide.', hasByline: true, hasDisclaimer: true, citationCount: 3 }).flags.some((f) => f.code === 'extra_review'));
assert('clean compliant article passes', checkArticle({ body: 'General info about anxiety management strategies and when to seek care.', hasByline: true, hasDisclaimer: true, citationCount: 3 }).pass === true);

console.log('\nRank math:');
assert('rank improvement is positive delta', rankDelta(8, 3) === 5);
assert('rank decline is negative delta', rankDelta(3, 8) === -5);
assert('newly ranked (was not ranked) is positive', rankDelta(null, 5) > 0);
assert('dropped out of ranking is negative', rankDelta(5, null) < 0);
assert('share of top-3 pins', shareOfTop3([1, 2, 3, 4, 12, 20]) === 50);

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
