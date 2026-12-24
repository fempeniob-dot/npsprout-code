// NPSprout — HIPAA compliance guardrails (pure logic, no I/O).
// Used to block AI review replies and article content that could confirm a
// patient relationship or expose protected health information.

export type ComplianceFlag = {
  code: string;
  severity: 'block' | 'warn';
  message: string;
  match?: string;
};

export type ComplianceResult = {
  pass: boolean; // true only when there are zero "block" flags
  flags: ComplianceFlag[];
};

// Phrases that imply the reviewer is/was a patient or reveal visit/treatment detail.
const PATIENT_RELATIONSHIP_PATTERNS: { re: RegExp; message: string }[] = [
  { re: /\byour (?:visit|appointment|treatment|medication|diagnosis|procedure|therapy|session|prescription|refill|results?|labs?)\b/i, message: 'Confirms a specific visit/treatment detail about the reviewer.' },
  { re: /\b(?:when you (?:came in|visited|saw)|during your (?:visit|appointment|stay))\b/i, message: 'Confirms the reviewer attended the practice.' },
  { re: /\b(?:as (?:my|our) patient|since you(?:'re| are) (?:my|our) patient|thanks for being (?:my|our) patient|as a patient of)\b/i, message: 'Confirms the reviewer is a patient.' },
  { re: /\byour (?:condition|symptoms?|illness|disorder)\b/i, message: 'References the reviewer\u2019s health condition.' },
  { re: /\bwe (?:treated|diagnosed|prescribed|saw) you\b/i, message: 'Confirms treatment of the reviewer.' },
];

// Condition / medication names that must never appear tied to a reviewer.
const CONDITION_TERMS = [
  'adhd', 'add', 'anxiety', 'depression', 'bipolar', 'ptsd', 'ocd', 'schizophrenia',
  'autism', 'insomnia', 'addiction', 'substance use', 'ozempic', 'wegovy', 'semaglutide',
  'tirzepatide', 'adderall', 'ritalin', 'xanax', 'suboptimal', 'suboxone', 'ketamine',
  'botox', 'testosterone', 'trt', 'hrt', 'menopause',
];

// Marketing / medical-claim words banned in article bodies.
const GUARANTEE_TERMS = ['cure', 'cures', 'guaranteed', 'guarantee', '100%', 'miracle', 'pain-free guaranteed', 'risk-free'];

// Controlled-substance / weight-loss topics that require extra provider review (warn, not block).
const EXTRA_REVIEW_TERMS = ['controlled substance', 'weight loss', 'weight-loss', 'semaglutide', 'ozempic', 'wegovy', 'tirzepatide', 'adderall', 'stimulant', 'benzodiazepine', 'opioid', 'ketamine'];

function firstMatch(text: string, re: RegExp): string | undefined {
  const m = text.match(re);
  return m ? m[0] : undefined;
}

/**
 * Check an AI-drafted (or human) review reply for HIPAA risks.
 * Any "block" flag means the reply cannot be posted until edited.
 */
export function checkReviewReply(reply: string): ComplianceResult {
  const flags: ComplianceFlag[] = [];
  const text = (reply || '').trim();

  if (!text) {
    return { pass: false, flags: [{ code: 'empty', severity: 'block', message: 'Reply is empty.' }] };
  }

  for (const p of PATIENT_RELATIONSHIP_PATTERNS) {
    const match = firstMatch(text, p.re);
    if (match) flags.push({ code: 'patient_relationship', severity: 'block', message: p.message, match });
  }

  const lower = text.toLowerCase();
  for (const term of CONDITION_TERMS) {
    // Block only when a condition/med term is tied to the reviewer with "your/you".
    const re = new RegExp(`\\byour[^.!?]{0,40}\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b|\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[^.!?]{0,20}\\byou\\b`, 'i');
    const m = firstMatch(text, re);
    if (m) flags.push({ code: 'health_detail', severity: 'block', message: `Ties a health/medication term ("${term}") to the reviewer.`, match: m });
  }

  // Length guardrail (spec: ≤ 4 sentences). Warn, don't block.
  const sentences = text.split(/[.!?]+\s/).filter((s) => s.trim().length > 0);
  if (sentences.length > 4) {
    flags.push({ code: 'too_long', severity: 'warn', message: `Reply is ${sentences.length} sentences; keep it to 4 or fewer.` });
  }

  const blocking = flags.some((f) => f.severity === 'block');
  return { pass: !blocking, flags };
}

export type ArticleComplianceInput = {
  body?: string | null;
  hasByline?: boolean;
  hasDisclaimer?: boolean;
  citationCount?: number;
};

/**
 * Article-level compliance checklist. Must pass before publishing.
 */
export function checkArticle(input: ArticleComplianceInput): ComplianceResult {
  const flags: ComplianceFlag[] = [];
  const text = (input.body || '').toLowerCase();

  if (!input.hasByline) flags.push({ code: 'missing_byline', severity: 'block', message: 'Missing "Medically reviewed by [Provider, credentials]" byline.' });
  if (!input.hasDisclaimer) flags.push({ code: 'missing_disclaimer', severity: 'block', message: 'Missing the medical disclaimer block.' });
  if ((input.citationCount ?? 0) < 2) flags.push({ code: 'few_citations', severity: 'block', message: 'Needs at least 2 reputable citations (CDC, NIH, NIMH, peer-reviewed, associations).' });

  for (const term of GUARANTEE_TERMS) {
    if (text.includes(term)) flags.push({ code: 'guarantee_claim', severity: 'block', message: `Contains a prohibited claim word: "${term}".`, match: term });
  }
  if (/\b(?:patient|client) (?:said|told|shared|wrote)\b|testimonial/.test(text)) {
    flags.push({ code: 'testimonial', severity: 'block', message: 'Appears to contain a patient testimonial or case detail.' });
  }
  for (const term of EXTRA_REVIEW_TERMS) {
    if (text.includes(term)) { flags.push({ code: 'extra_review', severity: 'warn', message: `Mentions "${term}" — flag for extra provider review (controlled substance / weight-loss).`, match: term }); break; }
  }

  const blocking = flags.some((f) => f.severity === 'block');
  return { pass: !blocking, flags };
}
