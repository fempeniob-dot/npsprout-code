/**
 * One-time: move saved directory passwords from the legacy key (derived from NEXTAUTH_SECRET)
 * onto the dedicated LISTING_VAULT_KEY. Safe to re-run; rows already on the vault key are skipped.
 *
 *   yarn tsx --require dotenv/config scripts/reencrypt-vault.ts            # dry run
 *   yarn tsx --require dotenv/config scripts/reencrypt-vault.ts --apply    # rewrite rows
 *
 * Run it only after LISTING_VAULT_KEY is set in every environment that reads the vault (deploy first).
 */
import { PrismaClient } from '@prisma/client';
import { isSealedWithVaultKey, openSecret, sealSecret } from '../lib/listings/vault';

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');

async function main() {
  if (!process.env.LISTING_VAULT_KEY) throw new Error('LISTING_VAULT_KEY is not set');
  const rows = await prisma.listingStatus.findMany({ where: { accountSecret: { not: null } }, select: { id: true, accountSecret: true } });
  let moved = 0, skipped = 0, unreadable = 0;
  for (const row of rows) {
    if (!row.accountSecret) continue;
    if (isSealedWithVaultKey(row.accountSecret)) { skipped++; continue; }
    const plain = openSecret(row.accountSecret);
    if (plain === null) { unreadable++; continue; }
    if (apply) {
      const sealed = sealSecret(plain);
      if (openSecret(sealed) !== plain) throw new Error(`Round-trip failed for ${row.id}`);
      await prisma.listingStatus.update({ where: { id: row.id }, data: { accountSecret: sealed } });
    }
    moved++;
  }
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', total: rows.length, moved, alreadyOnVaultKey: skipped, unreadable }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
