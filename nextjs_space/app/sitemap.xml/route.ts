import { headers } from 'next/headers';
import { TOOL_MARKETING } from '@/lib/tool-marketing-data';
import { COURSE_MARKETING } from '@/lib/course-marketing-data';
import { prisma } from '@/lib/db';
import { parseSiteDocument } from '@/lib/site/schema';
import { publishedArchitecture, visiblePages } from '@/lib/website-architecture';

export const dynamic = 'force-dynamic';

interface SitemapEntry {
  url: string;
  changeFrequency: string;
  priority: number;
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

  // Published practice websites (v1 service pages + v2 site documents)
  try {
    const sites = await prisma.websiteSettings.findMany({
      where: { published: true },
      select: {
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
