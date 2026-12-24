/**
 * Seeds the Chat Support knowledge base. Safe to re-run: only creates missing articles.
 * Run: yarn tsx --require dotenv/config scripts/seed-support-articles.ts
 */
import { prisma } from '../lib/db';
import { ensureSeedArticles } from '../lib/support/seed';

async function main() {
  const created = await ensureSeedArticles();
  const total = await prisma.supportArticle.count();
  console.log(`support articles: created ${created}, total ${total}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
