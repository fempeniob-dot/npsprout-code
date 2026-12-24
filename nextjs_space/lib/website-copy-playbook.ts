/**
 * Website Copy Playbook
 * ---------------------
 * One structured source of truth for HOW a practice website should be written,
 * per practice type. Three consumers read from it so they never drift apart:
 *   1. The instant (deterministic) draft builder      → lib/website-draft.ts
 *   2. The AI copywriter prompt                        → app/api/website-draft/route.ts
 *   3. The Launch Review readiness checklist           → components/website-launch-review.tsx
 *
 * Adding a new practice type = adding one entry to PLAYBOOKS. Nothing else changes.
 *
 * Grounding (conversion + health-literacy guidance for patient-facing practice sites):
 *   - Plain language at ~6th–8th grade reading level (CDC / AHRQ health-literacy toolkits)
 *   - Benefit-first, second-person headlines that name the concern, not the credential
 *   - Trust signals: real name + credentials, real photo, states, insurance, first-visit expectations
 *   - One clear primary action repeated 3–5× on the homepage; phone/email visible early
 *   - No outcome guarantees, no fabricated testimonials, HIPAA-safe
 */

export type PracticeTypeId = 'pmhnp';

export interface HeadlinePattern {
  /** Template with {{concern}}, {{city}}, {{practice}} tokens. */
  template: string;
  /** When to prefer this pattern. */
  when: 'concern' | 'city' | 'generic' | 'telehealth' | 'youth';
}

export interface ChecklistRule {
  id: string;
  label: string;
  /** Shown under the label in the Launch Review. */
  why: string;
  required: boolean;
  /** Section on the canvas this item deep-links to. */
  section: 'hero' | 'about' | 'services' | 'credentials' | 'contact' | 'faq' | 'insurance' | 'booking' | 'profile';
}

export interface CopyPlaybook {
  id: PracticeTypeId;
  label: string;
  /** The emotional state of the reader when they land. Drives tone. */
  readerState: string;
  /** Reading-level target, communicated to the AI and used as a soft check. */
  readingLevel: { minGrade: number; maxGrade: number };
  voice: string[];
  vocabulary: { prefer: string[]; avoid: string[] };
  trustSignals: string[];
  compliance: string[];
  ctaConventions: { primary: string; secondary: string; repeatPerPage: string };
  headlinePatterns: HeadlinePattern[];
  /** Default homepage section order for this practice type. */
  sectionOrder: string[];
  checklist: ChecklistRule[];
  /** Canonical FAQ questions readers in this vertical ask before booking. */
  faqSeeds: { q: string; a: (ctx: PlaybookContext) => string }[];
}

export interface PlaybookContext {
  practiceName: string;
  providerName: string;
  credentials: string; // e.g. "PMHNP-BC"
  concerns: string[];  // e.g. ["Anxiety", "Depression"]
  audience: string;    // adults | kids-teens | families | telehealth | in-person
  city: string;
  states: string[];
  insurances: string[];
  bookingUrl: string;
  email: string;
  phone: string;
}

const joinNatural = (items: string[]): string => {
  const a = items.filter(Boolean);
  if (a.length === 0) return '';
  if (a.length === 1) return a[0];
  if (a.length === 2) return `${a[0]} and ${a[1]}`;
  return `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}`;
};

export const PMHNP_PLAYBOOK: CopyPlaybook = {
  id: 'pmhnp',
  label: 'Psychiatric Mental Health NP',
  readerState:
    'Often anxious, overwhelmed, or exhausted; may have been putting this off for months; reading on a phone; needs to feel safe and understood within seconds.',
  readingLevel: { minGrade: 6, maxGrade: 8 },
  voice: [
    'Warm, calm, second person ("you"), first person for the provider ("I").',
    'Validate the reader\'s experience before describing the service.',
    'Short sentences and paragraphs (2–3 sentences). One idea per paragraph.',
    'Concrete and specific over impressive. Say what happens, not how great it is.',
    'Never fear-based. Never urgent-pressure. Never salesy.',
  ],
  vocabulary: {
    prefer: [
      'you deserve', 'personalized', 'together', 'at your pace', 'a plan that fits your life',
      'medication management', 'psychiatric evaluation', 'telehealth', 'now accepting new patients',
      'what to expect', 'no judgment', 'we start where you are',
    ],
    avoid: [
      'psychopharmacological', 'comorbid', 'presenting problem', 'clinical population', 'modalities',
      'cure', 'guaranteed', 'eliminate', 'transform your life', 'world-class', 'cutting-edge', 'synergy',
      'suffering from', 'mentally ill', 'addict', 'crazy', 'normal',
    ],
  },
  trustSignals: [
    'Provider\'s real name and credentials (PMHNP-BC) in the hero or credentials strip',
    'A real photo of the provider (not stock) in About',
    'States licensed / where patients can be seen; telehealth vs in-person stated plainly',
    'Insurance accepted (or a plain self-pay statement)',
    'What the first visit looks like — length, what is covered, what happens after',
    'How to reach the practice: phone and email visible early',
    '"Now accepting new patients" (or a wait-time statement) near the top',
  ],
  compliance: [
    'No outcome guarantees or promises of relief on a timeline.',
    'No fabricated testimonials or reviews. Testimonials must be real and consented; leave the section off until the provider adds their own.',
    'No PHI, no case examples with identifying detail.',
    'No claims of superiority over other clinicians or treatments.',
    'Controlled-substance policy, if mentioned, is stated neutrally.',
    'Crisis line note in the FAQ or contact area: this practice is not an emergency service; call or text 988 in a crisis.',
  ],
  ctaConventions: {
    primary: 'Schedule a Consultation',
    secondary: 'Call Now',
    repeatPerPage: 'Primary CTA in hero, after services, and in the contact section (3–5 total).',
  },
  headlinePatterns: [
    { when: 'concern', template: 'Relief from {{concern}} starts with being heard' },
    { when: 'concern', template: 'Psychiatric care for {{concern}} — at your pace' },
    { when: 'concern', template: 'Feel like yourself again. Care for {{concern}}.' },
    { when: 'city', template: 'Compassionate psychiatric care in {{city}}' },
    { when: 'telehealth', template: 'Psychiatric care from wherever you are' },
    { when: 'youth', template: 'Mental health care your child and family can trust' },
    { when: 'generic', template: 'Personalized psychiatric care, without the wait' },
  ],
  sectionOrder: ['hero', 'credentials', 'about', 'services', 'insurance', 'faq', 'contact'],
  checklist: [
    { id: 'name', label: 'Your name & credentials', why: 'Patients look for a real person before anything else.', required: true, section: 'credentials' },
    { id: 'hero', label: 'Headline speaks to your patients', why: 'Benefit-first, names the concern, no jargon.', required: true, section: 'hero' },
    { id: 'about', label: 'About section reviewed', why: 'Make sure it sounds like you. Edit any line by clicking it.', required: true, section: 'about' },
    { id: 'services', label: 'Services listed', why: 'What you treat and who you see.', required: true, section: 'services' },
    { id: 'contact', label: 'Phone or email visible', why: 'Someone ready to book must reach you in one tap.', required: true, section: 'contact' },
    { id: 'photo', label: 'Your photo', why: 'A real photo is the single strongest trust signal on a care site.', required: false, section: 'about' },
    { id: 'insurance', label: 'Insurance or self-pay stated', why: 'The #1 pre-booking question.', required: false, section: 'insurance' },
    { id: 'booking', label: 'Booking link', why: 'Removes the back-and-forth to get on your calendar.', required: false, section: 'booking' },
  ],
  faqSeeds: [
    {
      q: 'What happens at the first appointment?',
      a: () => 'Your first visit is a conversation, not a test. We talk through what has been going on, your history, and what you hope changes. If medication could help, I explain the options in plain language — including side effects — and we decide together. Plan on about 60 minutes.',
    },
    {
      q: 'Do you offer telehealth?',
      a: (c) => c.audience === 'in-person'
        ? 'Most visits are in person, and telehealth follow-ups are available when that is easier for you.'
        : `Yes. Visits are available by secure video${c.states.length ? ` for patients located in ${joinNatural(c.states)}` : ''}. You need a private space, a phone or computer with a camera, and an internet connection.`,
    },
    {
      q: 'Do you take insurance?',
      a: (c) => c.insurances.length
        ? `I currently accept ${joinNatural(c.insurances)}. If your plan is not listed, ask — I can provide a receipt you may be able to submit for out-of-network reimbursement.`
        : 'Please reach out and I will walk you through insurance and self-pay options before you commit to anything.',
    },
    {
      q: 'Will I have to take medication?',
      a: () => 'Not necessarily. Medication is one tool, and it is always your choice. We look at the whole picture — sleep, stress, support, and what has helped before — and build a plan you are comfortable with.',
    },
    {
      q: 'How soon can I be seen?',
      a: () => 'I am currently accepting new patients. Reach out and I will get back to you with the next available times.',
    },
    {
      q: 'What if I am in crisis right now?',
      a: () => 'This practice is not an emergency service. If you are in crisis or thinking about harming yourself, call or text 988 (Suicide & Crisis Lifeline) or go to your nearest emergency room.',
    },
  ],
};

export const PLAYBOOKS: Record<PracticeTypeId, CopyPlaybook> = {
  pmhnp: PMHNP_PLAYBOOK,
};

export function getPlaybook(id?: string | null): CopyPlaybook {
  return (id && (PLAYBOOKS as Record<string, CopyPlaybook>)[id]) || PMHNP_PLAYBOOK;
}

/** Render the playbook as compact rules for an LLM system prompt. */
export function playbookToPromptRules(pb: CopyPlaybook): string {
  return [
    `READER: ${pb.readerState}`,
    `READING LEVEL: grade ${pb.readingLevel.minGrade}–${pb.readingLevel.maxGrade}. Short sentences. Everyday words.`,
    `VOICE:\n- ${pb.voice.join('\n- ')}`,
    `PREFER WORDS LIKE: ${pb.vocabulary.prefer.join(', ')}`,
    `NEVER USE: ${pb.vocabulary.avoid.join(', ')}`,
    `TRUST SIGNALS TO SURFACE:\n- ${pb.trustSignals.join('\n- ')}`,
    `COMPLIANCE (non-negotiable):\n- ${pb.compliance.join('\n- ')}`,
    `CALLS TO ACTION: primary "${pb.ctaConventions.primary}", secondary "${pb.ctaConventions.secondary}". ${pb.ctaConventions.repeatPerPage}`,
    `HEADLINE PATTERNS (benefit-first, second person, name the concern): ${pb.headlinePatterns.map(h => `"${h.template}"`).join(' | ')}`,
  ].join('\n\n');
}

/** Cheap Flesch-Kincaid grade estimate used as a soft quality check. */
export function estimateGradeLevel(text: string): number {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  const sentences = Math.max(1, (clean.match(/[.!?]+/g) || []).length);
  const words = clean.split(' ').filter(Boolean);
  const wordCount = Math.max(1, words.length);
  const syllables = words.reduce((sum, w) => {
    const m = w.toLowerCase().replace(/[^a-z]/g, '').replace(/e$/, '').match(/[aeiouy]{1,2}/g);
    return sum + Math.max(1, m ? m.length : 1);
  }, 0);
  const grade = 0.39 * (wordCount / sentences) + 11.8 * (syllables / wordCount) - 15.59;
  return Math.round(grade * 10) / 10;
}

export { joinNatural };
