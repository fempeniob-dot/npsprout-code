/**
 * Stripe credentials — resolved at runtime from the admin-managed store first,
 * then from the deploy environment. Lets an admin paste the secret key, webhook
 * signing secret and publishable key on /admin/billing/stripe instead of needing
 * an env change + redeploy.
 *
 * The secret key and webhook signing secret are sealed with the AES-256-GCM
 * vault (lib/listings/vault.ts) before they touch the database and are NEVER
 * returned to the browser. `ensureStripeConfig()` hydrates process.env so all
 * existing synchronous Stripe code (getStripe / stripeConfigured / raw
 * process.env reads) keeps working unchanged — DB values win over env.
 */
import { prisma } from '@/lib/db';
import { sealSecret, openSecret } from '@/lib/listings/vault';

export const STRIPE_CONFIG_KEY = 'billing.stripe';

type StoredStripeConfig = {
  secretKeyEnc?: string | null;
  webhookSecretEnc?: string | null;
  publishableKey?: string | null;
  updatedAt?: string;
};

export type StripeFieldSource = 'db' | 'env' | 'none';

export type ResolvedStripeConfig = {
  secretKey: string | null;
  webhookSecret: string | null;
  publishableKey: string | null;
  source: {
    secretKey: StripeFieldSource;
    webhookSecret: StripeFieldSource;
    publishableKey: StripeFieldSource;
  };
  mode: 'live' | 'test' | null;
  updatedAt: string | null;
};

// Snapshot the ORIGINAL deploy env once, at module load, before any hydration
// overwrites process.env. This is the true "env" fallback — so clearing a DB
// value falls back to the real deploy value, not a stale hydrated one.
const ENV_ORIGINAL = {
  secretKey: process.env.STRIPE_SECRET_KEY || null,
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || null,
  publishableKey:
    process.env.STRIPE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
};

let cache: { at: number; data: ResolvedStripeConfig } | null = null;
const TTL_MS = 30_000;

async function readStored(): Promise<StoredStripeConfig | null> {
  try {
    const row = await prisma.adminConfig.findUnique({ where: { key: STRIPE_CONFIG_KEY } });
    return (row?.value as StoredStripeConfig) ?? null;
  } catch {
    return null;
  }
}

export function modeOf(secretKey: string | null): 'live' | 'test' | null {
  if (!secretKey) return null;
  if (secretKey.startsWith('sk_live_') || secretKey.startsWith('rk_live_')) return 'live';
  if (secretKey.startsWith('sk_test_') || secretKey.startsWith('rk_test_')) return 'test';
  return null;
}

/** Resolve the effective Stripe credentials (DB first, then env). Cached briefly. */
export async function getStripeConfig(force = false): Promise<ResolvedStripeConfig> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const stored = await readStored();
  const dbSecret = stored?.secretKeyEnc ? openSecret(stored.secretKeyEnc) : null;
  const dbWebhook = stored?.webhookSecretEnc ? openSecret(stored.webhookSecretEnc) : null;
  const dbPub = stored?.publishableKey || null;

  const secretKey = dbSecret ?? ENV_ORIGINAL.secretKey;
  const webhookSecret = dbWebhook ?? ENV_ORIGINAL.webhookSecret;
  const publishableKey = dbPub ?? ENV_ORIGINAL.publishableKey;

  const data: ResolvedStripeConfig = {
    secretKey,
    webhookSecret,
    publishableKey,
    source: {
      secretKey: dbSecret ? 'db' : ENV_ORIGINAL.secretKey ? 'env' : 'none',
      webhookSecret: dbWebhook ? 'db' : ENV_ORIGINAL.webhookSecret ? 'env' : 'none',
      publishableKey: dbPub ? 'db' : ENV_ORIGINAL.publishableKey ? 'env' : 'none',
    },
    mode: modeOf(secretKey),
    updatedAt: stored?.updatedAt ?? null,
  };
  cache = { at: Date.now(), data };
  return data;
}

/**
 * Hydrate process.env from the resolved config so synchronous Stripe helpers
 * read the admin-managed values. Idempotent and cheap — safe to await at the
 * top of any Stripe-touching request handler.
 */
export async function ensureStripeConfig(): Promise<void> {
  const cfg = await getStripeConfig();
  if (cfg.secretKey) process.env.STRIPE_SECRET_KEY = cfg.secretKey;
  else delete process.env.STRIPE_SECRET_KEY;
  if (cfg.webhookSecret) process.env.STRIPE_WEBHOOK_SECRET = cfg.webhookSecret;
  else delete process.env.STRIPE_WEBHOOK_SECRET;
  if (cfg.publishableKey) process.env.STRIPE_PUBLISHABLE_KEY = cfg.publishableKey;
}

export type SaveStripeInput = {
  // undefined = leave unchanged; '' or null = clear (fall back to env); string = set.
  secretKey?: string | null;
  webhookSecret?: string | null;
  publishableKey?: string | null;
};

export async function saveStripeConfig(input: SaveStripeInput): Promise<void> {
  const existing = (await readStored()) ?? {};
  const next: StoredStripeConfig = { ...existing };

  if (input.secretKey !== undefined) {
    const v = (input.secretKey ?? '').trim();
    next.secretKeyEnc = v ? sealSecret(v) : null;
  }
  if (input.webhookSecret !== undefined) {
    const v = (input.webhookSecret ?? '').trim();
    next.webhookSecretEnc = v ? sealSecret(v) : null;
  }
  if (input.publishableKey !== undefined) {
    const v = (input.publishableKey ?? '').trim();
    next.publishableKey = v || null;
  }
  next.updatedAt = new Date().toISOString();

  await prisma.adminConfig.upsert({
    where: { key: STRIPE_CONFIG_KEY },
    update: { value: next as any, category: 'billing', label: 'Stripe credentials' },
    create: { key: STRIPE_CONFIG_KEY, value: next as any, category: 'billing', label: 'Stripe credentials' },
  });
  cache = null;
  await ensureStripeConfig();
}

// ---- Validation (format checks only; the "Test connection" action proves the key works) ----

export function validateSecretKey(v: string): string | null {
  if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(v.trim()))
    return 'Secret key should look like sk_test_\u2026 or sk_live_\u2026';
  return null;
}
export function validateWebhookSecret(v: string): string | null {
  if (!/^whsec_[A-Za-z0-9]+$/.test(v.trim()))
    return 'Webhook signing secret should look like whsec_\u2026';
  return null;
}
export function validatePublishableKey(v: string): string | null {
  if (!/^pk_(test|live)_[A-Za-z0-9]+$/.test(v.trim()))
    return 'Publishable key should look like pk_test_\u2026 or pk_live_\u2026';
  return null;
}

function last4(v: string | null): string | null {
  return v ? v.slice(-4) : null;
}

export type StripeConfigStatus = {
  configured: boolean;
  mode: 'live' | 'test' | null;
  updatedAt: string | null;
  webhookUrl: string;
  secretKey: { set: boolean; last4: string | null; source: StripeFieldSource };
  webhookSecret: { set: boolean; last4: string | null; source: StripeFieldSource };
  publishableKey: { set: boolean; value: string | null; source: StripeFieldSource };
};

/** Masked status for the admin UI. Never exposes raw secret values. */
export async function stripeConfigStatus(): Promise<StripeConfigStatus> {
  const cfg = await getStripeConfig(true);
  const base = (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
  return {
    configured: !!cfg.secretKey,
    mode: cfg.mode,
    updatedAt: cfg.updatedAt,
    webhookUrl: `${base}/api/webhooks/stripe`,
    secretKey: { set: !!cfg.secretKey, last4: last4(cfg.secretKey), source: cfg.source.secretKey },
    webhookSecret: { set: !!cfg.webhookSecret, last4: last4(cfg.webhookSecret), source: cfg.source.webhookSecret },
    // Publishable keys are not secret — safe to return in full.
    publishableKey: { set: !!cfg.publishableKey, value: cfg.publishableKey, source: cfg.source.publishableKey },
  };
}
