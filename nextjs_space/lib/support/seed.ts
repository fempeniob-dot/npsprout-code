import { prisma } from '@/lib/db';
import { SUPPORT_ARTICLES_SEED } from './articles-seed';

/** Creates any starter article that does not exist yet (by slug). Never overwrites admin edits. Returns the number created. */
export async function ensureSeedArticles(options: { asDrafts?: boolean } = {}): Promise<number> {
  const existing = await prisma.supportArticle.findMany({ select: { slug: true } });
  const have = new Set(existing.map((e) => e.slug));
  let created = 0;
  for (const a of SUPPORT_ARTICLES_SEED) {
    if (have.has(a.slug)) continue;
    await prisma.supportArticle.create({
      data: {
        slug: a.slug,
        title: a.title,
        category: a.category,
        body: a.body,
        keywords: a.keywords,
        relatedPath: a.relatedPath ?? null,
        audience: a.audience ?? 'all',
        published: !options.asDrafts,
        source: options.asDrafts ? 'generated' : 'manual',
      },
    });
    created += 1;
  }
  return created;
}
