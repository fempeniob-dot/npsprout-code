// Server-only domain rollout configuration; do not import into client components.
import { env } from 'node:process';

export function domainSalesEnabled(): boolean {
  return env.DOMAIN_SALES_ENABLED?.trim().toLowerCase() === 'true';
}

/** Existing website tenancy uses the practice owner's User.id. */
export function domainPracticeAllowed(practiceId: string): boolean {
  if (!domainSalesEnabled() || !practiceId) return false;
  // Exact IDs only. No wildcard, email matching, or implicit admin bypass.
  return (env.DOMAIN_SALES_PRACTICE_ALLOWLIST || '').split(',').map(id => id.trim()).filter(Boolean).includes(practiceId);
}

const SETTING_NAMES = [
  'ENTRI_APPLICATION_ID', 'ENTRI_SECRET', 'ENTRI_WEBHOOK_SIGNING_SECRET',
  'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ZONE_ID', 'SITES_CNAME_TARGET',
  'SITES_PROXY_SECRET', 'CRON_SECRET', 'DOMAIN_SALES_ENABLED',
  'DOMAIN_SALES_PRACTICE_ALLOWLIST', 'ENTRI_DEBUG_MODE',
  'ENTRI_DISABLE_MAIL_UPSELL', 'ENTRI_FREE_DOMAIN',
] as const;

/** For the future admin-only panel. Never returns values, tokens or practice IDs. */
export function domainSettingsPresence() {
  return SETTING_NAMES.map(name => ({ name, configured: Boolean(env[name]?.trim()) }));
}
