import { headers } from 'next/headers';
import { TOOL_MARKETING } from '@/lib/tool-marketing-data';
import { COURSE_MARKETING } from '@/lib/course-marketing-data';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { parseSiteDocument } from '@/lib/site/schema';
import { publishedArchitecture, visiblePages } from '@/lib/website-architecture';

export const dynamic = 'force-dynamic';

interface SitemapEntry {
  url: string;
  changeFrequency: string;
  priority: number;
}

type VisualPages = { homePage?: string; project?: { pages?: { id?: string; slug?: string; visible?: boolean }[] } };
/**
 * Websites from the new builder. `pages` holds what is live now, by website, with '' for the home page. `gone` were live
 * before and are offline, so visitors cannot open their older pages either. A draft is never read.
 */
async function visualSites(): Promise<{ pages: Map<string, string[]>; gone: Set<string> }> {
  const pages = new Map<string, string[]>(), gone = new Set<string>();
  const rows = await prisma.visualWebsite.findMany({ where: { OR: [{ publishedAt: { not: null } }, { published: { not: Prisma.AnyNull } }] }, select: { id: true, publishedAt: true }, orderBy: { id: 'asc' }, take: 2000 });
  for (const row of rows) if (!row.publishedAt) gone.add(row.id);
  const live = rows.filter(row => row.publishedAt).map(row => row.id);
  // A few at a time: one website can be megabytes.
  for (let at = 0; at < live.length; at += 25) {
    for (const row of await prisma.visualWebsite.findMany({ where: { id: { in: live.slice(at, at + 25) } }, select: { id: true, published: true } })) {
      const site = row.published as VisualPages | null, list = site?.project?.pages;
      if (!Array.isArray(list) || !list.length) { gone.add(row.id); continue; }
      pages.set(row.id, ['', ...list.filter(page => page && page.id !== site!.homePage && page.visible !== false && typeof page.slug === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(page.slug)).map(page => page.slug!)]);
    }
  }
  return { pages, gone };
}

export async function GET() {
  const headersList = await headers();
  const host = headersList.get('x-forwarded-host') || headersList.get('host') || 'localhost:3000';
  const protocol = headersList.get('x-forwarded-proto') || 'https';
  const baseUrl = `${protocol}://${host}`;
  const now = new Date().toISOString();

  const entries: SitemapEntry[] = [
    { url: baseUrl, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/dashboard`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/referrals`, changeFrequency: 'daily', priority: 0.7 },
    { url: `${baseUrl}/psych-today`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/community-groups`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/bio-generator`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${baseUrl}/market-intelligence`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${baseUrl}/academy`, changeFrequency: 'weekly', priority: 0.9 },
    ...COURSE_MARKETING.map(course => ({
      url: `${baseUrl}/academy/${course.slug}`,
      changeFrequency: 'monthly',
      priority: 0.7,
    })),
    { url: `${baseUrl}/tools`, changeFrequency: 'weekly', priority: 0.8 },
    ...TOOL_MARKETING.map(tool => ({
      url: `${baseUrl}/tools/${tool.slug}`,
      changeFrequency: 'monthly',
      priority: 0.7,
    })),
    { url: `${baseUrl}/how-its-built`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/compare/listing-services`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/visibility-check`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/directory-listings`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/site-map`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  // Published practice websites (the new builder, v1 service pages + v2 site documents)
  try {
    const visual = await visualSites();
    const sites = await prisma.websiteSettings.findMany({
      where: { OR: [{ published: true }, { id: { in: [...visual.pages.keys()] } }] },
      select: {
        id: true,
        slug: true,
        siteVersion: true,
        publishedSiteDocument: true,
        publishedContent: true,
        siteArchitecture: true,
        servicePages: { where: { published: true }, select: { slug: true } },
      },
      take: 2000,
    });
    for (const s of sites) {
      const own = visual.pages.get(s.id);
      if (own) {
        for (const page of own) entries.push({ url: `${baseUrl}/practice/${s.slug}${page ? `/${page}` : ''}`, changeFrequency: 'monthly', priority: page ? 0.6 : 0.8 });
        continue;
      }
      if (visual.gone.has(s.id)) continue;
      entries.push({ url: `${baseUrl}/practice/${s.slug}`, changeFrequency: 'monthly', priority: 0.8 });
      if (s.siteVersion === 2) {
        const doc = parseSiteDocument(s.publishedSiteDocument);
        for (const p of doc?.pages ?? []) {
          if (p.slug) entries.push({ url: `${baseUrl}/practice/${s.slug}/${p.slug}`, changeFrequency: 'monthly', priority: 0.6 });
        }
      } else {
        const architecture = publishedArchitecture(s);
        const slugs = new Set([...s.servicePages.map(p => p.slug), ...(architecture ? visiblePages(architecture).map(p => p.slug).filter(Boolean) : [])]);
        for (const pageSlug of slugs) {
          entries.push({ url: `${baseUrl}/practice/${s.slug}/${pageSlug}`, changeFrequency: 'monthly', priority: 0.6 });
        }
      }
    }
  } catch (err) {
    console.error('[sitemap] failed to load practice sites', err);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(entry => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>${entry.changeFrequency}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
