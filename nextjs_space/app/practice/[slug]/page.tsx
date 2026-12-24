import { auth } from '@/auth';
import { redirectVisualPublication } from '@/lib/visual-builder/public';
import { metricToken } from '@/lib/website-metrics';
import { prisma } from '@/lib/db';
import { notFound } from 'next/navigation';
import { PublicSiteView } from '@/components/public-site-view';
import { publishedArchitecture } from '@/lib/website-architecture';
import { websitePlanAllows } from '@/lib/website-plan';
import { getLocalMarketMerge } from '@/lib/market/referral-pool';
import { cleanText } from '@/lib/sanitize-content';
import { parseSiteDocument } from '@/lib/site/schema';
import { SiteRenderer } from '@/components/site/site-renderer';
import { getPublicPracticeEmail } from '@/lib/np-inbox/mailbox';
import { headers } from 'next/headers';
import { connectedOrigin } from '@/lib/custom-domain/server';
import type { Metadata } from 'next';

async function requestOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') || h.get('host');
    if (!host) return process.env.NEXTAUTH_URL || '';
    const proto = h.get('x-forwarded-proto') || 'https';
    return `${proto}://${host}`;
  } catch {
    return process.env.NEXTAUTH_URL || '';
  }
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) return {};

  const settings = await prisma.websiteSettings.findUnique({
    where: { slug },
    include: { user: { include: { practiceProfile: true } } },
  });

  if (!settings || !settings.published) return {};

  // v2 (Atelier) sites carry their own SEO fields per page.
  if (settings.siteVersion === 2) {
    const doc = parseSiteDocument(settings.publishedSiteDocument);
    const home = doc?.pages[0];
    if (doc && home) {
      const origin = await requestOrigin();
      const own = connectedOrigin(settings);
      return {
        title: home.seoTitle,
        description: home.seoDescription,
        alternates: own ? { canonical: own } : origin ? { canonical: `${origin}/practice/${slug}` } : undefined,
        openGraph: { title: home.seoTitle, description: home.seoDescription, type: 'website', siteName: doc.meta.practiceName },
        twitter: { card: 'summary_large_image', title: home.seoTitle, description: home.seoDescription },
      };
    }
  }

  const live: any = settings.publishedContent ? { ...settings, brandStyle: null, stickyBooking: false, seoTitle: null, seoDescription: null, ...(settings.publishedContent as any) } : settings;
  const name = settings.user?.name ?? 'PMHNP Practice';
  const title = cleanText(live.seoTitle) || cleanText(live.heroTitle) || `${name} – Psychiatric Mental Health Services`;
  const description = cleanText(live.seoDescription) || (cleanText(live.heroSubtitle) || cleanText(live.aboutContent).slice(0, 160)) || `${name} provides compassionate psychiatric care and medication management.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
  };
}

export default async function PublicSitePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!slug) return notFound();

  const settings = await prisma.websiteSettings.findUnique({
    where: { slug },
    include: {
      servicePages: {
        where: { published: true },
        orderBy: { sortOrder: 'asc' },
        select: { title: true, slug: true, published: true },
      },
      user: {
        select: {
          name: true,
          firstName: true,
          lastName: true,
          email: true,
          plan: true,
          practiceProfile: {
            select: {
              practiceName: true,
              logoUrl: true,
              specialties: true,
              insurances: true,
              states: true,
              serviceCities: true,
              googlePlaceId: true,
              zipCode: true,
              phone: true,
              certifications: true,
              education: true,
              yearsExperience: true,
              bookingLink: true,
            },
          },
        },
      },
    },
  });

  if (settings) await redirectVisualPublication(settings.id, slug);
  if (!settings || !settings.published) return notFound();

  // v2 (Atelier) site: render the published SiteDocument. Legacy v1 sites
  // below are untouched.
  if (settings.siteVersion === 2) {
    const doc = parseSiteDocument(settings.publishedSiteDocument);
    if (doc) {
      // Publish the provisioned practice email so all public contact flows into the NP Inbox.
      const provEmail = await getPublicPracticeEmail(settings.userId);
      if (provEmail) doc.meta.email = provEmail;
      const session = await auth();
      const trackingToken = (session?.user as any)?.id === settings.userId ? null : metricToken(settings.id);
      const hideBuiltWith = Boolean(settings.hideBuiltWith) && websitePlanAllows(settings.user?.plan, 'remove-badge');
      return <SiteRenderer doc={doc} slug={slug} pageSlug="" trackingToken={trackingToken} hideBuiltWith={hideBuiltWith} origin={await requestOrigin()} />;
    }
  }

  // If a published snapshot exists, render from it so the live site only
  // reflects explicitly published changes (drafts autosave separately).
  // Legacy published sites (no snapshot yet) fall back to the live columns.
  const merged: any = settings.publishedContent
    ? { ...settings, brandStyle: null, stickyBooking: false, seoTitle: null, seoDescription: null, ...(settings.publishedContent as any) }
    : settings;

  merged.siteArchitecture = publishedArchitecture(settings);
  // The footer line can only be removed on the Starter website and up.
  if (!websitePlanAllows(settings.user?.plan, 'remove-badge')) merged.hideBuiltWith = false;

  // Bake the verified local-demand figure into the payload so the public page
  // (no auth session) can render the Local need section with a locked number.
  try {
    const zip = settings.user?.practiceProfile?.zipCode;
    if (zip) {
      const dm = await getLocalMarketMerge(zip, 'web');
      if (dm.local_demand_stat) {
        merged.localNeedSentence = dm.local_demand_stat;
        merged.localNeedArea = dm.county_name || '';
        merged.localNeedSource = 'CDC PLACES · Census ACS';
      }
    }
  } catch {
    // never block the public page on the demand lookup
  }
  // Legacy v1 sites: route public contact to the provisioned practice email (NP Inbox) at render time too.
  const provEmailV1 = await getPublicPracticeEmail(settings.userId);
  if (provEmailV1) merged.contactEmail = provEmailV1;
  const session = await auth();
  const trackingToken = session?.user?.id === settings.userId ? null : metricToken(settings.id);
  return <PublicSiteView settings={JSON.parse(JSON.stringify(merged))} trackingToken={trackingToken} />;
}