'use client';
// ===========================================================================
// returnTo plumbing for the "never stuck, never looping" locked-page flow.
//
// A locked tool's CTA carries ?returnTo=<the locked route>. After the member
// completes the unlock action, the shell reads this value and sends them back
// to where they were trying to go -- but ONLY when onboarding_v2 is enabled and
// the target is actually unlocked now. With the flag OFF (default) every helper
// here is dormant, so real users keep today's navigation exactly.
// ===========================================================================
import type { JourneyInfo } from '@/lib/journey';
import { JOURNEY_FEATURE_ROUTES } from '@/lib/journey';

// A returnTo value is honored only if it is a safe, internal, same-origin path.
export function isSafeInternalPath(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    return false;
  }
  if (!s.startsWith('/')) return false;
  if (s.startsWith('//') || s.startsWith('/\\')) return false; // protocol-relative / backslash tricks
  if (s.includes('://') || s.includes('\\')) return false;
  if (/[\u0000-\u001f]/.test(s)) return false; // control chars
  return true;
}

export function normalizeInternalPath(raw: string): string {
  let s = raw.trim();
  try {
    s = decodeURIComponent(s);
  } catch {
    /* keep raw */
  }
  return s;
}

// A route counts as locked when it maps to a feature still in lockedFeatures.
export function routeIsLocked(
  path: string,
  journey: Pick<JourneyInfo, 'lockedFeatures'> | null | undefined,
): boolean {
  if (!journey?.lockedFeatures?.length) return false;
  const base = path.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return journey.lockedFeatures.some((f) => {
    const r = JOURNEY_FEATURE_ROUTES[f];
    return !!r && (base === r || base.startsWith(r + '/'));
  });
}

// Pure validation used by the locked page and unit tests: internal + not locked.
export function safeReturnTo(
  raw: string | null | undefined,
  journey: Pick<JourneyInfo, 'lockedFeatures'> | null | undefined,
): string | null {
  if (!isSafeInternalPath(raw)) return null;
  const path = normalizeInternalPath(raw as string);
  if (routeIsLocked(path, journey)) return null;
  return path;
}

// Appends a validated returnTo onto an already-built href (run AFTER guidedHref
// so the tour param is preserved and returnTo is never dropped).
export function appendReturnTo(href: string, returnTo: string): string {
  const [beforeHash, hash] = href.split('#');
  const [p, query] = beforeHash.split('?');
  const params = new URLSearchParams(query ?? '');
  params.set('returnTo', returnTo);
  return `${p}?${params.toString()}${hash ? `#${hash}` : ''}`;
}

// Dev-only redirect-loop guard. Returns false (block the navigation) when the
// same route pair bounces more than twice within 3 seconds, and logs the chain.
const navLog: { pair: string; t: number }[] = [];
export function onboardingNavAllowed(from: string, to: string): boolean {
  if (typeof process !== 'undefined' && process.env.NODE_ENV === 'production') return true;
  const now = Date.now();
  const pair = `${from} -> ${to}`;
  const recent = navLog.filter((n) => now - n.t < 3000);
  const priorCount = recent.filter((n) => n.pair === pair).length;
  navLog.length = 0;
  navLog.push(...recent, { pair, t: now });
  if (priorCount >= 2) {
    // eslint-disable-next-line no-console
    console.error(
      '[onboarding] redirect loop detected, navigation stopped:',
      pair,
      'recent chain:',
      recent.map((n) => n.pair),
    );
    return false;
  }
  return true;
}

// Reads ?returnTo from the current URL and returns it only when onboarding_v2
// is enabled and the target is now unlocked. OFF (default) -> always null.
export async function returnToAfterUnlock(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('returnTo');
  if (!isSafeInternalPath(raw)) return null;
  const path = normalizeInternalPath(raw as string);
  try {
    const res = await fetch('/api/onboarding-state', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.enabled || !data?.state?.journey) return null;
    if (routeIsLocked(path, data.state.journey)) return null;
    return path;
  } catch {
    return null;
  }
}
