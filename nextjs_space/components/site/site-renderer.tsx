import Link from 'next/link';
import type { WithContext, MedicalBusiness, FAQPage, Person, Service, BreadcrumbList } from 'schema-dts';
import type { SiteDocument, SitePage } from '@/lib/site/schema';
import { paletteVars, CRISIS_LINE, ATELIER_PALETTES } from '@/lib/site/atelier';
import { atelierFontClass } from './site-fonts';
import { renderSection, AtelierButton, type SectionContext } from './sections';
import { WebsiteActivity } from '@/components/website-activity';
import { WebsiteMobileBooking } from '@/components/website-mobile-booking';
import { safeJsonLd } from '@/lib/safe-json-ld';

export interface SiteRendererProps {
  doc: SiteDocument;
  /** practice slug — /practice/[slug] */
  slug: string;
  /** '' for home, otherwise the page slug */
  pageSlug?: string;
  trackingToken?: string | null;
  preview?: boolean;
  hideBuiltWith?: boolean;
  /** absolute origin used for JSON-LD urls; optional */
  origin?: string;
  /** override link base (used by the studio preview route) */
  basePathOverride?: string;
}

export function findPage(doc: SiteDocument, pageSlug: string): SitePage | undefined {
  return doc.pages.find((p) => p.slug === pageSlug);
}

type JsonLdNode = WithContext<MedicalBusiness> | WithContext<Person> | WithContext<FAQPage> | WithContext<Service> | WithContext<BreadcrumbList>;

function buildJsonLd(doc: SiteDocument, page: SitePage, url: string, homeUrl: string): JsonLdNode[] {
  const { meta } = doc;
  const out: JsonLdNode[] = [];
  if (page.kind !== 'home') {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: meta.practiceName, item: homeUrl },
        { '@type': 'ListItem', position: 2, name: page.navLabel, item: url },
      ],
    });
  }
  if (page.kind === 'service') {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: page.navLabel,
      ...(page.seoDescription ? { description: page.seoDescription } : {}),
      url,
      serviceType: page.navLabel,
      provider: { '@type': 'MedicalBusiness', name: meta.practiceName, url: homeUrl, ...(meta.phone ? { telephone: meta.phone } : {}) },
      areaServed: meta.telehealthStates.length
        ? meta.telehealthStates.map((s) => ({ '@type': 'State' as const, name: s }))
        : { '@type': 'City', name: meta.city },
    });
  }
  if (page.kind === 'home') {
    const business: WithContext<MedicalBusiness> = {
      '@context': 'https://schema.org',
      '@type': 'MedicalBusiness',
      name: meta.practiceName,
      url,
      description: meta.narrative,
      ...(meta.phone ? { telephone: meta.phone } : {}),
      ...(meta.email ? { email: meta.email } : {}),
      address: { '@type': 'PostalAddress', addressLocality: meta.city, ...(meta.state ? { addressRegion: meta.state } : {}), addressCountry: 'US' },
      ...(meta.telehealthStates.length ? { areaServed: meta.telehealthStates.map((s) => ({ '@type': 'State' as const, name: s })) } : {}),
    };
    const provider: WithContext<Person> = {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: meta.providerName,
      ...(meta.credentials ? { honorificSuffix: meta.credentials } : {}),
      jobTitle: 'Psychiatric Mental Health Nurse Practitioner',
      worksFor: { '@type': 'MedicalBusiness', name: meta.practiceName },
      url,
    };
    out.push(business, provider);
  }
  const faq = page.sections.find((s) => s.kind === 'faq');
  if (faq && faq.kind === 'faq') {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.items.map((i) => ({ '@type': 'Question' as const, name: i.question, acceptedAnswer: { '@type': 'Answer' as const, text: i.answer } })),
    });
  }
  return out;
}

export function SiteRenderer({ doc, slug, pageSlug = '', trackingToken, preview = false, hideBuiltWith = false, origin = '', basePathOverride }: SiteRendererProps) {
  const page = findPage(doc, pageSlug) ?? doc.pages[0];
  const basePath = basePathOverride ?? `/practice/${slug}`;
  const contactPage = doc.pages.find((p) => p.kind === 'contact');
  const ctaHref = doc.meta.bookingUrl || (contactPage ? `${basePath}/${contactPage.slug}` : `${basePath}#contact`);
  const ctx: SectionContext = { doc, slug, ctaHref, basePath, preview };
  const navPages = doc.pages.filter((p) => p.kind !== 'home');
  const palette = ATELIER_PALETTES[doc.design.palette];
  const jsonLd = buildJsonLd(doc, page, `${origin}${basePath}${page.slug ? `/${page.slug}` : ''}`, `${origin}${basePath}`);
  const year = 2026; // matches the v1 footer; bump on the yearly release

  return (
    <div className={`${atelierFontClass} min-h-screen antialiased`} style={{ ...paletteVars(doc.design.palette), fontFamily: 'var(--at-font-body)' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      {!preview && <WebsiteActivity token={trackingToken} bookingLinks={[doc.meta.bookingUrl]} />}
      {!preview && doc.meta.bookingUrl && <WebsiteMobileBooking href={doc.meta.bookingUrl} color={palette.accent} token={trackingToken} />}

      <header className="sticky top-0 z-30 border-b backdrop-blur" style={{ borderColor: 'var(--at-line)', backgroundColor: 'color-mix(in srgb, var(--at-bg) 88%, transparent)' }}>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-6 py-4 sm:px-10">
          <Link href={basePath} className="flex items-center gap-3">
            {doc.design.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={doc.design.logoUrl} alt={`${doc.meta.practiceName} logo`} className="h-9 w-auto" />
            ) : (
              <span className="text-lg tracking-tight" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>{doc.meta.practiceName}</span>
            )}
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm md:flex">
            {navPages.map((p) => (
              <Link key={p.slug} href={`${basePath}/${p.slug}`} className="underline-offset-4 hover:underline" style={{ color: p.slug === page.slug ? 'var(--at-ink)' : 'var(--at-muted)' }}>
                {p.navLabel}
              </Link>
            ))}
          </nav>
          <div className="hidden sm:block">
            <AtelierButton href={ctaHref}>{doc.meta.bookingUrl ? 'Book' : 'Contact'}</AtelierButton>
          </div>
        </div>
        <nav aria-label="Primary mobile" className="flex gap-5 overflow-x-auto px-6 pb-3 text-sm md:hidden">
          {navPages.map((p) => (
            <Link key={p.slug} href={`${basePath}/${p.slug}`} className="shrink-0 underline-offset-4 hover:underline" style={{ color: p.slug === page.slug ? 'var(--at-ink)' : 'var(--at-muted)' }}>
              {p.navLabel}
            </Link>
          ))}
        </nav>
      </header>

      <main>{page.sections.map((section, i) => renderSection(section, ctx, `${page.slug}-${section.kind}-${i}`))}</main>

      <footer className="border-t px-6 py-14 sm:px-10" style={{ borderColor: 'var(--at-line)' }}>
        <div className="mx-auto grid w-full max-w-6xl gap-10 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3">
            <p className="text-lg" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>{doc.meta.practiceName}</p>
            <p className="text-sm" style={{ color: 'var(--at-muted)' }}>
              {doc.meta.providerName}{doc.meta.credentials ? `, ${doc.meta.credentials}` : ''} · {doc.meta.city}{doc.meta.state ? `, ${doc.meta.state}` : ''}
            </p>
            <p className="max-w-[60ch] text-xs leading-relaxed" style={{ color: 'var(--at-muted)' }}>{CRISIS_LINE}</p>
          </div>
          <div className="flex flex-col gap-2 text-sm md:items-end">
            {navPages.map((p) => (
              <Link key={p.slug} href={`${basePath}/${p.slug}`} className="underline-offset-4 hover:underline" style={{ color: 'var(--at-muted)' }}>{p.navLabel}</Link>
            ))}
            <p className="mt-4 text-xs" style={{ color: 'var(--at-muted)' }}>© {year} {doc.meta.practiceName}</p>
            {!hideBuiltWith && (
              <p className="text-xs" style={{ color: 'var(--at-muted)' }}>
                Made with <a href="/practice-websites" target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 hover:underline" style={{ color: 'var(--at-accent)' }}>NP Sprout</a>
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
