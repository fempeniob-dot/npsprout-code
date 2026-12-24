/**
 * One place for the app's public address.
 * NEXTAUTH_URL is set per environment at runtime; the fallback is only used when it is missing
 * (callers that read it must be force-dynamic so the build-time value is not frozen).
 */
export const DEFAULT_SITE_HOST = 'npc-marketing-preview.abacusai.app';

/** Absolute origin without a trailing slash, e.g. https://npc-marketing-preview.abacusai.app */
export function siteUrl(): string {
  return (process.env.NEXTAUTH_URL || `https://${DEFAULT_SITE_HOST}`).replace(/\/+$/, '');
}

/** Hostname used for request-derived origins when no host header is present. */
export function siteHost(): string {
  try {
    return new URL(siteUrl()).hostname;
  } catch {
    return DEFAULT_SITE_HOST;
  }
}
