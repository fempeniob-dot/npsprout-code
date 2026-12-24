import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import {
  DEMO_PRACTICE, DEMO_PROVIDERS, DEMO_KPIS, DEMO_NEXT_ACTIONS, DEMO_INTEGRATIONS,
  DEMO_IMPRESSIONS, DEMO_GBP_SEARCH_KEYWORDS, DEMO_REVIEWS, DEMO_RATING_DISTRIBUTION,
  DEMO_REPLY_TEMPLATES, DEMO_RANK_ROWS, DEMO_PACK_COMPETITORS, DEMO_RANK_INSIGHTS,
  DEMO_GSC, DEMO_OPPORTUNITIES, DEMO_ARTICLES, demoGrid,
} from '@/lib/npsprout/demo';

export const dynamic = 'force-dynamic';

// Admin-only. Serves the Demo-mode dataset for the NPSprout console.
export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  return NextResponse.json({
    demo: true,
    practice: DEMO_PRACTICE,
    providers: DEMO_PROVIDERS,
    kpis: DEMO_KPIS,
    nextActions: DEMO_NEXT_ACTIONS,
    integrations: DEMO_INTEGRATIONS,
    gbp: {
      impressions: DEMO_IMPRESSIONS,
      searchKeywords: DEMO_GBP_SEARCH_KEYWORDS,
      reviews: DEMO_REVIEWS,
      ratingDistribution: DEMO_RATING_DISTRIBUTION,
      replyTemplates: DEMO_REPLY_TEMPLATES,
    },
    rank: {
      rows: DEMO_RANK_ROWS,
      packCompetitors: DEMO_PACK_COMPETITORS,
      insights: DEMO_RANK_INSIGHTS,
      grid: demoGrid(5),
    },
    content: {
      gsc: DEMO_GSC,
      opportunities: DEMO_OPPORTUNITIES,
      articles: DEMO_ARTICLES,
    },
  });
}
