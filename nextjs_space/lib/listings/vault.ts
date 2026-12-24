import crypto from 'crypto';

/**
 * Directory account passwords are sealed with AES-256-GCM before they touch the database.
 * Key: LISTING_VAULT_KEY — a dedicated secret, so resetting the sign-in secret never locks the vault.
 * Older rows were sealed with a key derived from NEXTAUTH_SECRET; openSecret still tries that legacy key,
 * and `yarn tsx --require dotenv/config scripts/reencrypt-vault.ts` moves them onto LISTING_VAULT_KEY.
 * Keep LISTING_VAULT_KEY stable once set.
 */
function deriveKey(base: string): Buffer {
  return crypto.createHash('sha256').update(`listing-vault:${base}`).digest();
}

/** Keys to try when opening: the dedicated vault key first, then the legacy sign-in-secret key. */
function vaultKeys(): Buffer[] {
  const keys: Buffer[] = [];
  if (process.env.LISTING_VAULT_KEY) keys.push(deriveKey(process.env.LISTING_VAULT_KEY));
  if (process.env.NEXTAUTH_SECRET) keys.push(deriveKey(process.env.NEXTAUTH_SECRET));
  if (!keys.length) throw new Error('Password vault is not configured');
  return keys;
}

function vaultKey(): Buffer {
  return vaultKeys()[0];
}

export function sealSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', vaultKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ct.toString('base64url')].join(':');
}

function openWith(key: Buffer, iv: string, tag: string, ct: string): string | null {
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** Null when empty, tampered with, or sealed under a key we no longer have. */
export function openSecret(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  const [v, iv, tag, ct] = sealed.split(':');
  if (v !== 'v1' || !iv || !tag || !ct) return null;
  for (const key of vaultKeys()) {
    const plain = openWith(key, iv, tag, ct);
    if (plain !== null) return plain;
  }
  return null;
}

/** True when the value opens with the dedicated LISTING_VAULT_KEY (not only with the legacy key). */
export function isSealedWithVaultKey(sealed: string | null | undefined): boolean {
  if (!sealed || !process.env.LISTING_VAULT_KEY) return false;
  const [v, iv, tag, ct] = sealed.split(':');
  if (v !== 'v1' || !iv || !tag || !ct) return false;
  return openWith(deriveKey(process.env.LISTING_VAULT_KEY), iv, tag, ct) !== null;
}

// No look-alike characters (0/O, 1/l/I) and only symbols directory sign-up forms accept.
const SETS = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%*?'];

export function generatePassword(length = 16): string {
  const all = SETS.join('');
  const chars = SETS.map((s) => s[crypto.randomInt(s.length)]);
  while (chars.length < length) chars.push(all[crypto.randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
