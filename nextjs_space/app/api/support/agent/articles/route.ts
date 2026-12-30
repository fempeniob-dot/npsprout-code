export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSupportAgent } from '@/lib/support/require-agent';
import { tokenize } from '@/lib/support/matcher';
import { articlePath } from '@/lib/task-links';

/** GET /api/support/agent/articles?q= — published articles for the "Insert article" picker (reps + admins). */
export async function GET(req: Request) {
  const { me, response } = await requireSupportAgent();
  if (!me) return response;
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 80);
  const rows = await prisma.supportArticle.findMany({ where: { published: true }, select: { id: true, title: true, category: true, body: true, relatedPath: true, keywords: true }, orderBy: { title: 'asc' } });
  const tokens = tokenize(q);
  const scored = rows
    .map((a) => {
      if (!q) return { a, score: 1 };
      const hay = `${a.title} ${a.keywords.join(' ')} ${a.body}`.toLowerCase();
      let score = hay.includes(q) ? 5 : 0;
      for (const t of tokens) if (hay.includes(t)) score += 1;
      return { a, score };
    })
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score || x.a.title.localeCompare(y.a.title))
    .slice(0, 12);
  return NextResponse.json({ articles: scored.map(({ a }) => ({ id: a.id, title: a.title, category: a.category, body: a.body, relatedPath: articlePath(a.relatedPath) })) });
}
