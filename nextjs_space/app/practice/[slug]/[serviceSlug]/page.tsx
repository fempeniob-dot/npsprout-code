import { auth } from '@/auth';
import { redirectVisualPublication } from '@/lib/visual-builder/public';
import { metricToken } from '@/lib/website-metrics';
import { prisma } from '@/lib/db';
import { notFound } from 'next/navigation';
import { ServicePageView } from '@/components/service-page-view';
import { PublicSiteView } from '@/components/public-site-view';
import { publishedArchitecture, visiblePages } from '@/lib/website-architecture';
import { parseSiteDocument } from '@/lib/site/schema';
import { websitePlanAllows } from '@/lib/website-plan';
import { SiteRenderer, findPage } from '@/components/site/site-renderer';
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string; serviceSlug: string }> }): Promise<Metadata> {
  const { slug, serviceSlug } = await params;
  if (!slug || !serviceSlug) return {};

  const settings = await prisma.websiteSettings.findUnique({
    where: { slug },
    include: {
      servicePages: { where: { slug: serviceSlug, published: true } },
      user: { include: { practiceProfile: true } },
    },
  });

  if (!settings || !settings.published) return {};

  if (settings.siteVersion === 2) {
    const doc = parseSiteDocument(settings.publishedSiteDocument);
    const v2page = doc ? findPage(doc, serviceSlug) : undefined;
    if (doc && v2page) {
      const origin = await requestOrigin();
      return {
        title: v2page.seoTitle,
        description: v2page.seoDescription,
        alternates: connectedOrigin(settings) ? { canonical: `${connectedOrigin(settings)}/${serviceSlug}` } : origin ? { canonical: `${origin}/practice/${slug}/${serviceSlug}` } : undefined,
        openGraph: { title: v2page.seoTitle, description: v2page.seoDescription, type: 'website', siteName: doc.meta.practiceName },
      };
    }
  }

  const architecture = publishedArchitecture(settings);
  const architecturePage = architecture ? visiblePages(architecture).find(p => p.slug === serviceSlug) : undefined;
  if (architecturePage) {
    const origin = await requestOrigin();
    return { title: architecturePage.seoTitle || architecturePage.title, description: architecturePage.seoDescription || architecturePage.description, alternates: { canonical: connectedOrigin(settings) ? `${connectedOrigin(settings)}/${serviceSlug}` : `${origin}/practice/${slug}/${serviceSlug}` }, openGraph: { title: architecturePage.seoTitle || architecturePage.title, description: architecturePage.seoDescription || architecturePage.description, type: 'website' } };
  }
  if (!settings.servicePages?.[0]) return {};
  const page = settings.servicePages[0];
  const practiceName = settings.user?.practiceProfile?.practiceName || settings.user?.name || 'Practice';
  const title = page.seoTitle || `${page.title} | ${practiceName}`;
  const description = page.seoDescription || page.content?.slice(0, 160) || `${page.title} services at ${practiceName}`;

  return {
    title,
    description,
    openGraph: { title, description, type: 'website' },
  };
}

export default async function ServicePageRoute({ params }: { params: Promise<{ slug: string; serviceSlug: string }> }) {
  const { slug, serviceSlug } = await params;
  if (!slug || !serviceSlug) return notFound();

  const settings = await prisma.websiteSettings.findUnique({
    where: { slug },
    include: {
      servicePages: { where: { published: true }, orderBy: { sortOrder: 'asc' } },
      user: {
        select: {
          name: true, firstName: true, lastName: true,
          plan: true,
          practiceProfile: {
            select: {
              practiceName: true,
              bookingLink: true,
              phone: true, logoUrl: true, specialties: true, insurances: true, states: true, serviceCities: true, zipCode: true, certifications: true, education: true, yearsExperience: true,
            },
          },
        },
      },
    },
  });

  if (settings) await redirectVisualPublication(settings.id, slug, serviceSlug);
  if (!settings || !settings.published) return notFound();

  // v2 (Atelier) site: any non-home page of the published document.
  if (settings.siteVersion === 2) {
    const doc = parseSiteDocument(settings.publishedSiteDocument);
    if (doc) {
      // Publish the provisioned practice email so all public contact flows into the NP Inbox.
      const provEmail = await getPublicPracticeEmail(settings.userId);
      if (provEmail) doc.meta.email = provEmail;
    }
    const v2page = doc ? findPage(doc, serviceSlug) : undefined;
    if (doc && v2page && v2page.slug !== '') {
      const session = await auth();
      const trackingToken = (session?.user as any)?.id === settings.userId ? null : metricToken(settings.id);
      return <SiteRenderer doc={doc} slug={slug} pageSlug={serviceSlug} trackingToken={trackingToken} hideBuiltWith={Boolean(settings.hideBuiltWith) && websitePlanAllows(settings.user?.plan, 'remove-badge')} origin={await requestOrigin()} />;
    }
    if (doc) return notFound();
  }

  const architecture = publishedArchitecture(settings);
  if (architecture) {
    const page = visiblePages(architecture).find(p => p.slug === serviceSlug && p.kind !== 'home');
    if (page) {
      const session = await auth();
      const trackingToken = session?.user?.id === settings.userId ? null : metricToken(settings.id);
      const live = { ...settings, ...(settings.publishedContent as any || {}), siteArchitecture: architecture };
      if (!websitePlanAllows(settings.user?.plan, 'remove-badge')) live.hideBuiltWith = false;
      const provEmailV1 = await getPublicPracticeEmail(settings.userId);
      if (provEmailV1) live.contactEmail = provEmailV1;
      return <PublicSiteView settings={JSON.parse(JSON.stringify(live))} pageSlug={serviceSlug} trackingToken={trackingToken} />;
    }
    if (architecture.pages.some(p => p.slug === serviceSlug)) return notFound();
  }
  const page = settings.servicePages.find(p => p.slug === serviceSlug);
  if (!page) return notFound();

  const live = settings.publishedContent ? { ...settings, brandStyle: null, stickyBooking: false, ...(settings.publishedContent as any) } : settings;
  const session = await auth();
  const trackingToken = session?.user?.id === settings.userId ? null : metricToken(settings.id);
  return (
    <ServicePageView
      trackingToken={trackingToken}
      page={JSON.parse(JSON.stringify(page))}
      settings={JSON.parse(JSON.stringify(live))}
    />
  );
}
