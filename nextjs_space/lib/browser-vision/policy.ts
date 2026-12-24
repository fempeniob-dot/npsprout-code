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
    '/website-builder', '/dashboard', '/workspace', '/analytics', '/practice-websites',
    '/how-it-works', '/directory-listings', '/referral-network', '/tools', '/practice-info',
    '/settings', '/onboarding', '/inbox', '/referrals', '/reviews', '/listings', '/academy',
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
  return path === '/website' ? '/website-builder' : path;
}

export function allowedPage(raw: string): boolean {
  if (!/^\/[A-Za-z0-9_/-]*$/.test(raw) || raw.includes('//')) return false;
  const path = normalizeAppPath(raw);
  // Website agents may inspect/control only the visual editor, not chooser/basic/premium editors.
  if (path === '/website-builder' || (path.startsWith('/website-builder/') && !/^\/website-builder\/[A-Za-z0-9_-]+\/stage$/.test(path))) return false;
  if (VISION_POLICY.protectedRoots.some((p) => path === p || path.startsWith(p + '/'))) return false;
  return VISION_POLICY.allowedPaths.some((p) => path === p || path.startsWith(p + '/'));
}

export function redact(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g, '[phone]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[private]')
    .replace(/\b(?:\d[ -]?){13,19}\b/g, '[private]');
}

export function hasSensitiveRequest(text: string) {
  return (
    /\b(patient|diagnosis|diagnoses|medical record|date of birth|password|secret|api key|credit card|social security)\b/i.test(
      text
    ) || redact(text) !== text
  );
}
