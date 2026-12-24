/**
 * Phase 2 — Learn in the flow of work.
 *
 * A single, fast "knowledge check" for each tool, surfaced inside the tool via
 * the ToolEducationPanel. The goal is retrieval practice at the exact moment a
 * PMHNP is about to act — one question, immediate feedback, a plain-English
 * explanation, and a nudge back into doing the work.
 *
 * Copy stays conservative and HIPAA-safe (no guarantees, no invented
 * testimonials, no PHI) and mirrors the paired Academy course so there is one
 * consistent voice across learn and act.
 */

export interface KnowledgeCheck {
  /** The prompt. Keep it to one clear decision. */
  question: string;
  /** 3–4 answer options. */
  options: string[];
  /** Index of the correct option. */
  correctIndex: number;
  /** Why the answer is right — the actual teaching moment. */
  explanation: string;
}

/**
 * Keyed by TOOL_MARKETING slug. One high-signal question per tool keeps the
 * check to a few seconds so it never interrupts the flow of work.
 */
export const TOOL_KNOWLEDGE_CHECKS: Record<string, KnowledgeCheck> = {
  'referral-builder': {
    question: 'A therapist referred you a patient two months ago and you have not been in touch since. What is the highest-value next move?',
    options: [
      'Wait for them to send another referral before reaching out',
      'Send a brief, specific thank-you and a useful update — no ask attached',
      'Add them to a mass email newsletter',
      'Only reconnect if you happen to run into them',
    ],
    correctIndex: 1,
    explanation: 'Referral relationships are kept warm by giving, not asking. A specific, no-strings thank-you keeps you top-of-mind and makes the next referral far more likely than waiting passively.',
  },
  'review-booster': {
    question: 'When is the best moment to ask a patient for a review?',
    options: [
      'Right after they express that they are happy with their care',
      'At the very first appointment',
      'Randomly, whenever you remember',
      'Only after they cancel or leave the practice',
    ],
    correctIndex: 0,
    explanation: 'Timing is everything. Asking right after a patient voices satisfaction captures genuine goodwill — the request feels natural, not transactional, and converts far better.',
  },
  'pt-optimizer': {
    question: 'You can list in two Psychology Today areas. How should you choose them?',
    options: [
      'Pick the two closest ZIP codes to your office',
      'Choose the two areas with the highest demand and lowest matching competition',
      'Pick the two wealthiest neighborhoods regardless of demand',
      'Choose randomly — area does not affect inquiries',
    ],
    correctIndex: 1,
    explanation: 'Your listing areas are your highest-leverage PT decision. Demand data plus your real, filtered competition count tells you where your profile will actually surface to the right patients.',
  },
  'community-groups': {
    question: 'What kind of first post earns trust fastest in a local Facebook or professional group?',
    options: [
      'A direct "I am accepting new patients" advertisement',
      'A genuinely helpful, educational post with no sales pitch',
      'A link to your booking page and nothing else',
      'Reposting the same message across every group at once',
    ],
    correctIndex: 1,
    explanation: 'Groups reward contribution before promotion. Leading with helpful, de-identified education builds credibility so that when you do mention your practice, the group already trusts you.',
  },
  'bio-generator': {
    question: 'What makes a practice bio actually convert a reader into an inquiry?',
    options: [
      'Listing every credential and certification you hold',
      'Speaking to the patient’s concern and who you help, in plain language',
      'Using as much clinical jargon as possible to sound expert',
      'Keeping it as short and vague as possible',
    ],
    correctIndex: 1,
    explanation: 'Patients hire the provider who “gets” them. A bio that names who you help and the problem you solve — in warm, plain language — converts far better than a credential list.',
  },
  'website-builder': {
    question: 'What is the single most important element “above the fold” on your practice homepage?',
    options: [
      'A long paragraph about your training history',
      'A clear statement of who you help plus an obvious way to book',
      'A stock photo slideshow',
      'A list of every insurance code you accept',
    ],
    correctIndex: 1,
    explanation: 'Visitors decide in seconds. A clear “who you help” headline paired with an obvious booking action turns more of that first-glance attention into actual appointments.',
  },
  'analytics': {
    question: 'Your inquiries dipped this month. What is the most useful first question?',
    options: [
      'Which channel changed — and what did I do differently there?',
      'Should I abandon marketing entirely?',
      'Is the whole practice failing?',
      'Nothing — numbers move randomly and cannot be learned from',
    ],
    correctIndex: 0,
    explanation: 'Analytics turn guesswork into decisions. Isolating which channel moved — and what action preceded the change — tells you exactly where to double down or adjust.',
  },
  'daily-moves': {
    question: 'You only have 15 minutes today. What is the best use of Daily Moves?',
    options: [
      'Skip it entirely unless you have an hour free',
      'Do even one small move to keep the momentum and streak alive',
      'Wait until the weekend to do a big batch',
      'Only act on days you feel motivated',
    ],
    correctIndex: 1,
    explanation: 'Consistency compounds. One small move a day beats occasional bursts — it keeps marketing a habit rather than a project you keep postponing.',
  },
  'card-creator': {
    question: 'Why does a handwritten card outperform an email for referral outreach?',
    options: [
      'It is cheaper than sending an email',
      'It is far more likely to be opened and feels personal and memorable',
      'It lets you attach more marketing links',
      'It reaches more people at once',
    ],
    correctIndex: 1,
    explanation: 'Physical mail cuts through a crowded inbox. A handwritten card gets opened almost every time and signals real effort — which is exactly what deepens a referral relationship.',
  },
  'social-content-studio': {
    question: 'What is the safest, most effective way to build authority on social media as a PMHNP?',
    options: [
      'Share de-identified educational content consistently, 2–3 times a week',
      'Post detailed patient stories to show real results',
      'Only post when you have a new opening to fill',
      'Repost others’ content without adding anything',
    ],
    correctIndex: 0,
    explanation: 'Consistent, de-identified education positions you as the local expert while staying fully HIPAA-safe — the combination that steadily earns trust and inquiries.',
  },
};

export function getKnowledgeCheck(slug: string): KnowledgeCheck | undefined {
  return TOOL_KNOWLEDGE_CHECKS[slug];
}
