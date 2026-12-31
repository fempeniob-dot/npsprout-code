/** Member app navigation uses the member's existing authentication and feature permissions. */
export const VISION_POLICY = {
  // Raised from 2 -> 8 so multi-step visual tasks don't fly blind.
  maxScreenshots: 8,
  maxImageBytes: 900_000,
  maxRequestBytes: 1_300_000,
  maxDimension: 800,
  maxCapturePixels: 6_000_000,
  captureTimeoutMs: 15_000,
  taskTtlMs: 15 * 60_000,
  // Keep credential/payment/admin boundaries; normal member screens have no agent-only ban.
  protectedRoots: ['/checkout', '/mail-credits', '/card-orders', '/auth', '/copilot/connect', '/fulfillment', '/admin'],
  allowedPaths: [
    '/dashboard', '/agents', '/needs-ok', '/workspace', '/analytics', '/practice-websites',
    '/how-it-works', '/directory-listings', '/referral-network', '/tools', '/practice-info',
    '/settings', '/onboarding', '/referrals', '/reviews', '/listings', '/academy',
    '/academy-onboarding', '/bio-generator', '/community-groups', '/content-calendar',
    '/content-studio', '/content', '/follow-up-sequences', '/get-found-on-google', '/grow',
    '/growth-advisor', '/growth-guide', '/guides', '/launch', '/lead-attribution', '/learning',
    '/market-intelligence', '/practice-brand-kit', '/psych-today', '/social-content', '/templates',
  ],
};

export const SENSITIVE_SELECTOR =
  '[data-sensitive], [data-agent-private], [data-concierge-widget], [data-browser-console], [data-page-agent-ignore], iframe, object, embed, input[type="password"], input[type="hidden"], input[type="email"], input[type="tel"], input[autocomplete*="cc-"], input[autocomplete*="password"], input[autocomplete="one-time-code"], [name*="ssn" i], [name*="patient" i], [name*="token" i], [name*="secret" i], [name*="diagnos" i], [data-private], [role="dialog"], [role="menu"]';

export function normalizeAppPath(raw: string): string {
  const path = raw.replace(/\/$/, '') || '/';
  return path === '/website' || path === '/website-builder' || path.startsWith('/website-builder/') ? '/my-website' : path;
}

export function allowedPage(raw: string): boolean {
  if (!/^\/[A-Za-z0-9_/-]*$/.test(raw) || raw.includes('//')) return false;
  const path = normalizeAppPath(raw);
  // The website is changed on the server, where it is checked and can be undone, so agents never work on this screen.
  if (path === '/my-website' || path.startsWith('/my-website/')) return false;
  // The inbox holds possible patient messages, so on-screen agents never read or capture it (D45).
  if (path === '/inbox' || path.startsWith('/inbox/')) return false;
  if (VISION_POLICY.protectedRoots.some((p) => path === p || path.startsWith(p + '/'))) return false;
  return VISION_POLICY.allowedPaths.some((p) => path === p || path.startsWith(p + '/'));
}

/** The website builder holds public website content, so the practice's own phone, email and service words belong there. */
export function websiteEditorPage(page?: string | null): boolean {
  return typeof page === 'string' && /^\/my-website(\/|$)/.test(page);
}

export function redact(text: string, page?: string | null): string {
  const contacts = websiteEditorPage(page)
    ? text
    : text
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
        .replace(/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g, '[phone]');
  return contacts
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[private]')
    .replace(/\b(?:\d[ -]?){13,19}\b/g, '[private]');
}

/** Credentials and wording about one identifiable patient stay blocked in the website editor too. */
const EDITOR_SECRET_RE = /\b(passwords?|passcode|secret key|client secret|api key|credit card number|card number|cvv|social security|medical records? (?:number|no\b|#)|mrn|date of birth|dob)\b/i;
const ONE_PATIENT_RE = [
  /\bpatient,?\s+(?:named|called|name is)\b/i,
  /\b[Pp]atient,?\s+(?!(?:Portal|Forms?|Care|Center|Resources?|Reviews?|Experience|Education|Safety|Support|Information|Privacy|Rights|Intake|Login)\b)[A-Z][a-z]+(?:\s+[A-Z][a-z.]*)?,?\s+(?:is|was|has|had|came|started|takes|told|said|suffers|lives)\b/,
  /\b(?!(?:Every|Each|Anyone|Everyone|Someone|Nobody|If|When|What|Once|Who|You|Child|Teen|Adult|Autism|Anxiety|Depression)\b)[A-Z][a-z]+(?:\s+[A-Z][a-z.]*)?\s+(?:was|has been|had been)\s+(?:\w+\s+)?diagnosed\b/,
];

/** Everyday wording about patients in general. A name after "new patient" is not on this list, so it stays blocked. */
const PUBLIC_PATIENT_RE = [
  /\b(?:new\s+)?patients?\s+(?:portal|forms?|care|center|resources?|reviews?|experience|education|safety|support|information|privacy|rights|intake|login)\b/gi,
  /\bpatient\s+(?:centered|focused|first|friendly)\b/gi,
  /\b(?:every|each|any)\s+patient\b(?!\s*:)/gi,
  /\b(?:new|existing|returning|established|prospective)\s+patient(?=\s*(?:[.,!?"]|$)|\s+(?:visits?|appointments?|evaluations?|consultations?|specials?|offers?|packets?|paperwork|registration|inquir(?:y|ies)|questions?|calls?|sessions?|welcome)\b)/gi,
];
/** "patients" in general is fine. Naming people, or telling one patient's story, is not. */
const NAMED_PATIENTS_RE = [
  /\bpatients,?\s+(?:named|called)\b/i,
  /\bone of (?:my|our|her|his|their|the) patients\b/i,
  /\b[Pp]atients(?::|,)?\s+(?:(?:like|such as|including)\s+)?[A-Z][a-z]+\s+(?:and\s+)?[A-Z][a-z]+(?:\s+(?:and\s+)?[A-Z][a-z]+)*\s*(?:[;(]|(?:is|are|was|were|has|have|had|came|started|told|said)\b)/,
  /\b[Pp]atients\s+(?:like|such as|including)\s+[A-Z][a-z]+\s+[A-Z][a-z]+\b/,
];

export function hasSensitiveRequest(text: string, page?: string | null) {
  if (websiteEditorPage(page)) {
    // Normalize common key separators/casing before inspection, not before rendering.
    const normalized = text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
    // Permit public wording about patients in general, not one person's story or records.
    const publicCopy = PUBLIC_PATIENT_RE.reduce((copy, r) => copy.replace(r, 'public service'), normalized);
    return EDITOR_SECRET_RE.test(normalized) || /\b(?:access|refresh|auth|bearer|session)\s*token\b|\b(?:private|secret)\s*key\b|\bclient\s*secret\b/i.test(normalized) ||
      /\bpatient\b|\bmedical\s+records?\b|\bssn\b/i.test(publicCopy) ||
      NAMED_PATIENTS_RE.some((r) => r.test(normalized)) ||
      ONE_PATIENT_RE.some((r) => new RegExp(r.source, 'i').test(normalized)) || redact(text, page) !== text;
  }
  return (
    /\b(patient|diagnosis|diagnoses|medical record|date of birth|password|secret|api key|credit card|social security)\b/i.test(
      text
    ) || redact(text) !== text
  );
}
