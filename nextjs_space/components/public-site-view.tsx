'use client';

import { WebsiteActivity } from '@/components/website-activity';
import { WebsiteMobileBooking } from '@/components/website-mobile-booking';
import { brandAttributes, validBookingUrl, validEmbedUrl } from '@/lib/website-experience';
import brandStyles from './website-brand.module.css';
import { PremiumPracticeHero } from '@/components/premium-practice-hero';
import { getGlassDesign } from '@/lib/website-glass-designs';
import glassStyles from './glass-practice.module.css';
import { getPw150kDesign } from '@/lib/website-pw150k-designs';
import pwStyles from './pw150k-practice.module.css';
import { isPremiumDesign } from '@/lib/website-template-gallery';
import { safeJsonLd } from '@/lib/safe-json-ld';
import Image from 'next/image';
import { parseArchitecture, visiblePages, pageAddress } from '@/lib/website-architecture';
import { WebsitePageNavigation } from '@/components/website-page-navigation';
import { WebsiteInnerPage } from '@/components/website-inner-page';
import architectureStyles from './website-architecture.module.css';
import { getReferenceDesign } from '@/lib/website-reference-designs';
import { useState, Fragment } from 'react';
import { WebsiteVideoEmbed } from '@/components/website-video-embed';
import type { VideoBlock } from '@/lib/video-embed';
import { Brain, Phone, Mail, MapPin, CheckCircle2, Shield, Clock, Calendar, Star, Send, MessageSquare, Loader2, ThumbsUp } from 'lucide-react';
import { cleanText, toParagraphs, toListItems } from '@/lib/sanitize-content';
import { getFontPairing, fontVars } from '@/lib/website-theme-presets';
import { variantOf } from '@/lib/website-section-variants';
import { resolveSectionBackground, imageAdjustStyle } from '@/lib/website-section-styles';
import { getDesignKit, type DesignKit } from '@/lib/website-design-kits';
import { realTestimonials, displayProviderName } from '@/lib/website-placeholder-testimonials';

interface PracticeProfile {
  logoUrl?: string | null;
  practiceName: string | null;
  specialties: string[];
  insurances: string[];
  states: string[];
  serviceCities?: string[];
  googlePlaceId?: string | null;
  zipCode: string | null;
  phone: string | null;
  certifications: string[];
  education: string | null;
  yearsExperience: number | null;
  bookingLink: string | null;
}

interface ServicePageData {
  title: string;
  slug: string;
  published: boolean;
}

interface SiteSettings {
  siteArchitecture?: unknown;
  slug?: string;
  brandStyle?: Record<string,string> | null;
  stickyBooking?: boolean;
  heroTitle: string | null;
  heroSubtitle: string | null;
  aboutContent: string | null;
  servicesContent: string | null;
  servicesList?: Array<{ name: string; description?: string }> | null;
  whatToExpect?: Array<{ title: string; description?: string }> | null;
  heroImageUrl?: string | null;
  providerPhotoUrl?: string | null;
  sectionVariants?: Record<string, string> | null;
  sectionStyles?: any;
  imageMeta?: any;
  fontPairing?: string | null;
  designStyle?: string | null;
  ctaLabel?: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  primaryColor: string | null;
  bookingUrl: string | null;
  theme: string;
  faqItems: any;
  enabledSections?: string[];
  localNeedSentence?: string | null;
  localNeedArea?: string | null;
  localNeedSource?: string | null;
  testimonials?: Array<{ name: string; quote: string; condition?: string }> | null;
  servicePages?: ServicePageData[];
  user?: {
    name: string | null;
    firstName?: string | null;
    lastName?: string | null;
    practiceProfile: PracticeProfile | null;
  };
}

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington, DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};
const stateName = (abbr: string) => STATE_NAMES[String(abbr).toUpperCase()] || abbr;

const DEFAULT_SECTIONS = ['hero', 'credentials', 'about', 'whatToExpect', 'services', 'testimonials', 'insurance', 'faq', 'contact'];

/* ─── Design-kit presentation helpers ─── */

// Decorative hero backdrop that gives each template a distinct "designed" feel.
function HeroBackdrop({ kit, color }: { kit: DesignKit; color: string }) {
  switch (kit.heroDecoration) {
    case 'rule':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none">
          <div className="absolute left-1/2 -translate-x-1/2 top-10 h-px w-24" style={{ backgroundColor: `${color}59` }} />
          <div className="absolute left-1/2 -translate-x-1/2 bottom-10 h-px w-24" style={{ backgroundColor: `${color}59` }} />
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full border" style={{ borderColor: `${color}1A` }} />
          <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full border" style={{ borderColor: `${color}14` }} />
        </div>
      );
    case 'blobs':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-16 -left-10 w-80 h-80 rounded-full blur-3xl opacity-50" style={{ background: `radial-gradient(circle, ${color}33, transparent 70%)` }} />
          <div className="absolute -bottom-24 -right-10 w-96 h-96 rounded-full blur-3xl opacity-50" style={{ background: `radial-gradient(circle, ${color}26, transparent 70%)` }} />
        </div>
      );
    case 'mesh':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(60% 80% at 15% 10%, ${color}1F 0%, transparent 55%), radial-gradient(50% 70% at 90% 20%, ${color}17 0%, transparent 55%), linear-gradient(180deg, ${color}0A, transparent 40%)` }} />
      );
    case 'shapes':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-10 left-[8%] w-16 h-16 rounded-2xl rotate-12" style={{ backgroundColor: `${color}1F` }} />
          <div className="absolute bottom-12 left-[20%] w-10 h-10 rounded-full" style={{ backgroundColor: `${color}2E` }} />
          <div className="absolute top-16 right-[12%] w-12 h-12 rounded-full" style={{ backgroundColor: `${color}26` }} />
          <div className="absolute bottom-16 right-[22%] w-14 h-14 rounded-2xl -rotate-6" style={{ backgroundColor: `${color}1A` }} />
        </div>
      );
    case 'airy':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(80% 60% at 50% 0%, ${color}14 0%, transparent 60%)` }} />
      );
    case 'band':
      return (
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ backgroundImage: `linear-gradient(${color}0F 1px, transparent 1px), linear-gradient(90deg, ${color}0F 1px, transparent 1px)`, backgroundSize: '38px 38px' }} />
      );
    default:
      return null;
  }
}

// A small kicker label above headings — a hallmark of professionally-designed sites.
function Eyebrow({ kit, color, children, onDark = false }: { kit: DesignKit; color: string; children: React.ReactNode; onDark?: boolean }) {
  if (!kit.showEyebrow) return null;
  const pill = kit.eyebrowClass.includes('rounded-full');
  return (
    <span
      className={`${kit.eyebrowClass} ${pill && !onDark ? '' : ''}`}
      style={
        pill
          ? { backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : `${color}14`, color: onDark ? '#fff' : color }
          : { color: onDark ? 'rgba(255,255,255,0.85)' : color }
      }
    >
      {children}
    </span>
  );
}

// Section heading with optional eyebrow + accent underline, styled by the kit.
function SectionTitle({
  kit, color, eyebrow, title, subtitle, align,
}: {
  kit: DesignKit; color: string; eyebrow?: string; title: string; subtitle?: string; align?: 'center' | 'left';
}) {
  const a = align || kit.sectionTitleAlign;
  const isCenter = a === 'center';
  return (
    <div className={`mb-10 ${isCenter ? 'text-center' : 'text-left'}`}>
      {eyebrow && (
        <div className={`mb-2.5 ${isCenter ? 'flex justify-center' : ''}`}>
          <Eyebrow kit={kit} color={color}>{eyebrow}</Eyebrow>
        </div>
      )}
      <h2 className={`text-2xl sm:text-3xl font-bold ${kit.sectionTitleClass}`} style={{ color }}>{title}</h2>
      {kit.accentUnderline && (
        <div className={`mt-3 h-1 w-14 rounded-full ${isCenter ? 'mx-auto' : ''}`} style={{ backgroundColor: color }} />
      )}
      {subtitle && <p className={`text-sm text-gray-500 mt-3 ${isCenter ? '' : ''}`}>{subtitle}</p>}
    </div>
  );
}

export function PublicSiteView({ settings, preview = false, ownerPreview = false, trackingToken, pageSlug = '', onNavigate }: { settings: SiteSettings; preview?: boolean; ownerPreview?: boolean; trackingToken?: string | null; pageSlug?: string; onNavigate?: (slug: string) => void }) {
  const [previewSlug, setPreviewSlug] = useState(pageSlug);
  const architecture = parseArchitecture(settings.siteArchitecture);
  const pages = architecture ? visiblePages(architecture) : [];
  const activeSlug = preview && !onNavigate ? previewSlug : pageSlug;
  const activePage = (preview ? architecture?.pages || [] : pages).find(p => p.slug === activeSlug && p.kind !== 'home');
  // Embedded previews navigate local page state, never fictitious published URLs.
  const basePath = preview ? '#website-preview' : `/practice/${settings.slug}`;
  const navigatePreview: React.MouseEventHandler<HTMLDivElement> = event => {
    if (!preview) return;
    const anchor = (event.target as HTMLElement).closest('a');
    if (!anchor) return;
    const href = anchor.getAttribute('href') || '';
    if (href === '#contact' && architecture) {
      event.preventDefault();
      const contact = pages.find(p => p.kind === 'contact');
      if (contact) { setPreviewSlug(contact.slug); onNavigate?.(contact.slug); }
    } else if (href === basePath || href.startsWith(`${basePath}/`)) {
      event.preventDefault();
      const slug = href.slice(basePath.length).replace(/^\//, '').split('#')[0];
      if (pages.some(p => p.slug === slug)) { setPreviewSlug(slug); onNavigate?.(slug); }
    } else if (!href.startsWith('#')) { event.preventDefault(); return; }
    else return;
    let scrollParent = event.currentTarget.parentElement;
    while (scrollParent && scrollParent.scrollHeight <= scrollParent.clientHeight) scrollParent = scrollParent.parentElement;
    scrollParent?.scrollTo({ top: 0 });
  };
  const color = settings?.primaryColor ?? '#6B46C1';
  const profile = settings?.user?.practiceProfile;
  // Never print a bare login handle (e.g. "testing") as the provider's public name.
  const providerName = displayProviderName(settings?.user);
  const name = providerName || profile?.practiceName || 'PMHNP Practice';
  const enabledSections = activePage ? (activePage.kind === 'contact' ? ['contact'] : []) : settings?.enabledSections?.length ? settings.enabledSections : DEFAULT_SECTIONS;
  // Template sample reviews are illustrative only; never show them as real patient stories.
  const testimonials = realTestimonials(settings?.testimonials);
  const primaryCity = profile?.serviceCities?.[0] || null;
  const primaryState = profile?.states?.[0] || null;
  const locationLabel = [primaryCity, primaryState].filter(Boolean).join(', ');
  const heroEyebrow = locationLabel ? `Psychiatric Care · ${locationLabel}` : 'Psychiatric Care';
  const siteText = [settings?.heroTitle, settings?.heroSubtitle, settings?.aboutContent, settings?.servicesContent].map(cleanText).join(' ').toLowerCase();
  const mentionsTelehealth = /telehealth|virtual|video visit|online visit/.test(siteText);
  const servicesList = (Array.isArray(settings?.servicesList) ? settings.servicesList.filter((s: any) => s?.name) : [])
    .map((s: any) => ({ name: cleanText(s.name), description: cleanText(s.description) }));
  const whatToExpect = (Array.isArray(settings?.whatToExpect) ? settings.whatToExpect.filter((s: any) => s?.title) : [])
    .map((s: any) => ({ title: cleanText(s.title), description: cleanText(s.description) }));
  const servicesContentItems = (!servicesList.length && settings?.servicesContent) ? toListItems(settings.servicesContent) : [];
  const practiceName = profile?.practiceName || name;
  const bookingHref = (settings as any).bookingUrl || profile?.bookingLink || null;
  const ctaLabel = settings?.ctaLabel || 'Schedule a Consultation';
  const pairing = getFontPairing(settings?.fontPairing);
  const heroVariant = variantOf(settings?.sectionVariants, 'hero');
  const aboutVariant = variantOf(settings?.sectionVariants, 'about');
  const servicesVariant = variantOf(settings?.sectionVariants, 'services');
  const kit = getDesignKit(settings?.designStyle);
  const heroMeta = settings?.imageMeta?.hero || null;
  const providerMeta = settings?.imageMeta?.provider || null;
  const publishedServicePages = (settings?.servicePages || []).filter(p => p.published);

  // Safe embedded videos (YouTube/Vimeo/Loom), rendered after their anchor
  // section. Any whose anchor section isn't enabled falls to the bottom.
  const allVideoBlocks: VideoBlock[] = !activePage && Array.isArray((settings as any)?.videoBlocks) ? (settings as any).videoBlocks : [];
  const videoBlocksFor = (sectionId: string) => allVideoBlocks.filter(b => b.after === sectionId);
  const trailingVideos = allVideoBlocks.filter(b => !enabledSections.includes(b.after));

  // Build JSON-LD schema for LocalBusiness / MedicalBusiness
  const schemaData: any = {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: practiceName,
    description: cleanText(settings.aboutContent) || cleanText(settings.heroSubtitle) || `${practiceName} provides psychiatric mental health services.`,
    ...(settings.contactPhone && { telephone: settings.contactPhone }),
    ...(settings.contactEmail && { email: settings.contactEmail }),
    ...(profile?.zipCode && {
      address: {
        '@type': 'PostalAddress',
        postalCode: profile.zipCode,
        ...(profile.states?.length && { addressRegion: profile.states[0] }),
        addressCountry: 'US',
      },
    }),
    medicalSpecialty: 'Psychiatric',
    ...(profile?.bookingLink && { url: profile.bookingLink }),
    priceRange: '$$',
  };

  // FAQ schema
  const faqItems = settings.faqItems as Array<{ q: string; a: string }> | null;
  const faqSchema = !activePage && faqItems?.length ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  } : null;

  // Person schema for the provider (only when we actually know their name)
  const personSchema: any = providerName ? {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: providerName,
    jobTitle: 'Psychiatric Mental Health Nurse Practitioner',
    ...(profile?.education && { alumniOf: profile.education }),
    ...(profile?.specialties?.length && {
      knowsAbout: profile.specialties,
    }),
  } : null;

  return (
    <div onClickCapture={navigatePreview} data-reference-template={getReferenceDesign(settings.designStyle)?.id} data-website-page={activePage?.slug || 'home'} className={`pmh-site min-h-screen bg-white ${architectureStyles.site} ${brandStyles.site} ${settings.stickyBooking && validBookingUrl(bookingHref) ? brandStyles.hasSticky : ''} ${getGlassDesign(settings.designStyle) ? glassStyles.site : ''} ${getPw150kDesign(settings.designStyle) ? pwStyles.site : ''}`} {...brandAttributes(settings.brandStyle)} data-glass-design={getGlassDesign(settings.designStyle)?.id} data-pw-design={getPw150kDesign(settings.designStyle)?.id} style={{ ...fontVars(settings?.fontPairing), ['--site-color' as string]: color }}>
      {!preview && <WebsiteActivity token={trackingToken} bookingLinks={[bookingHref, profile?.bookingLink]} />}
      {settings.stickyBooking && validBookingUrl(bookingHref) && <WebsiteMobileBooking href={bookingHref!} color={color} token={preview ? null : trackingToken} />}
      {pairing.googleHref && <link rel="stylesheet" href={pairing.googleHref} />}
      <style>{`.pmh-site{font-family:var(--font-body);}.pmh-site h1,.pmh-site h2,.pmh-site h3{font-family:var(--font-heading);}.pmh-bg>.pmh-bg-inner>section{background:transparent !important;}.pmh-on-dark>.pmh-bg-inner>section>div>h2,.pmh-on-dark>.pmh-bg-inner>section>div>p,.pmh-on-dark>.pmh-bg-inner>section>div>div>h2,.pmh-on-dark>.pmh-bg-inner>section>div>div>p{color:#fff !important;}`}</style>
      {/* Schema Markup */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schemaData) }} />
      {personSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(personSchema) }} />}
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }} />}

      {/* Nav */}
      {architecture ? <WebsitePageNavigation key={activeSlug} architecture={architecture} base={basePath} active={activeSlug} name={practiceName} logo={profile?.logoUrl} color={color} booking={bookingHref} /> : <nav className="border-b" style={{ borderColor: `${color}20` }}>
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: color }}>
              {profile?.logoUrl ? <div className="relative aspect-square w-8 overflow-hidden rounded-lg bg-white"><Image src={profile.logoUrl} alt={`${practiceName} logo`} fill sizes="32px" className="object-contain" onError={event => { event.currentTarget.style.visibility = 'hidden'; }} /></div> : <Brain className="w-5 h-5 text-white" />}
            </div>
            <span className="font-bold" style={{ color }}>{practiceName}</span>
          </div>
          <div className="flex items-center gap-3">
            {publishedServicePages.length > 0 && (
              <div className="hidden md:flex items-center gap-2">
                {publishedServicePages.slice(0, 4).map(sp => (
                  <a key={sp.slug} href={`/practice/${(settings as any).slug}/${sp.slug}`} className="text-sm text-gray-600 hover:underline" style={{ ['--hover-color' as string]: color }}>{sp.title}</a>
                ))}
              </div>
            )}
            {((settings as any).bookingUrl || profile?.bookingLink) && (
              <a
                href={(settings as any).bookingUrl || profile?.bookingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
                style={{ backgroundColor: color }}
              >
                <Calendar className="w-4 h-4" /> Book Appointment
              </a>
            )}
          </div>
        </div>
      </nav>}

      {architecture && activePage && <WebsiteInnerPage page={activePage} architecture={architecture} base={basePath} color={color} image={settings.heroImageUrl} providerImage={settings.providerPhotoUrl} practiceName={practiceName} booking={bookingHref} />}
      {/* Render sections in user-defined order */}
      {enabledSections.map((sectionId) => {
        const __node = (() => {
        switch (sectionId) {
case 'hero': {
            const heroImg = settings?.heroImageUrl;
            const onImage = heroImg && heroVariant !== 'split';
            const ctaButtons = (
              <div className={`flex flex-col sm:flex-row gap-3 mt-8 ${heroVariant === 'centered' ? 'justify-center' : 'justify-start'}`}>
                <a href={bookingHref || '#contact'} {...(bookingHref ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={`inline-flex items-center justify-center gap-2 px-8 py-4 ${kit.btnRadius} font-semibold text-base shadow-lg hover:shadow-xl transition-all bg-white`} style={{ color }}>
                  <Calendar className="w-5 h-5" /> {ctaLabel}
                </a>
                {settings?.contactPhone && (
                  <a href={`tel:${settings.contactPhone}`} className={`inline-flex items-center justify-center gap-2 px-8 py-4 ${kit.btnRadius} font-semibold text-base border-2 transition-colors ${onImage ? 'border-white/70 text-white hover:bg-white/10' : ''}`} style={onImage ? {} : { borderColor: color, color }}>
                    <Phone className="w-5 h-5" /> Call Now
                  </a>
                )}
              </div>
            );
            const titleText = cleanText(settings?.heroTitle) || 'Compassionate Psychiatric Care';
            const subText = cleanText(settings?.heroSubtitle) || 'Expert mental health treatment tailored to your unique needs';

            if (isPremiumDesign(settings.designStyle)) {
              return <PremiumPracticeHero key="hero" design={settings.designStyle!} color={color} image={heroImg} practiceName={practiceName} meta={heroMeta} title={<h1>{titleText}</h1>} subtitle={<p>{subText}</p>} actions={ctaButtons} caption={typeof heroMeta?.caption === 'string' ? heroMeta.caption : undefined} />;
            }
            if (heroVariant === 'split') {
              return (
                <section key="hero" className="relative overflow-hidden" style={{ backgroundColor: `${color}0D` }}>
                  <HeroBackdrop kit={kit} color={color} />
                  <div className="relative max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center px-4 py-16 sm:py-24">
                    <div className="text-left">
                      {kit.showEyebrow && <div className="mb-3"><Eyebrow kit={kit} color={color}>{heroEyebrow}</Eyebrow></div>}
                      <h1 className={`text-4xl sm:text-5xl font-bold ${kit.heroTitleClass}`} style={{ color }}>{titleText}</h1>
                      <p className="mt-5 text-lg sm:text-xl text-gray-600">{subText}</p>
                      {ctaButtons}
                    </div>
                    {heroImg && (
                      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden shadow-lg bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={heroImg} alt={heroMeta?.alt || `Welcoming care at ${practiceName}`} className="absolute inset-0 w-full h-full" style={imageAdjustStyle(heroMeta)} />
                      </div>
                    )}
                  </div>
                </section>
              );
            }

            return (
              <section key="hero" className="relative overflow-hidden">
                {heroImg && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={heroImg} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full" style={imageAdjustStyle(heroMeta)} />
                    <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${color}CC 0%, ${color}A6 50%, ${color}E6 100%)` }} />
                  </>
                )}
                {!heroImg && <div className="absolute inset-0" style={{ backgroundColor: `${color}0D` }} />}
                {!heroImg && <HeroBackdrop kit={kit} color={color} />}
                <div className={`relative mx-auto px-4 py-24 sm:py-28 ${heroVariant === 'left' ? 'max-w-3xl text-left' : 'max-w-4xl text-center'}`}>
                  {kit.showEyebrow && <div className={`mb-3 ${heroVariant === 'left' ? '' : 'flex justify-center'}`}><Eyebrow kit={kit} color={color} onDark={!!onImage}>{heroEyebrow}</Eyebrow></div>}
                  <h1 className={`text-4xl sm:text-5xl font-bold ${kit.heroTitleClass} ${onImage ? 'text-white' : ''}`} style={onImage ? {} : { color }}>
                    {titleText}
                  </h1>
                  <p className={`mt-5 text-lg sm:text-xl ${heroVariant === 'left' ? '' : 'max-w-2xl mx-auto'} ${onImage ? 'text-white/90' : 'text-gray-600'}`}>
                    {subText}
                  </p>
                  {ctaButtons}
                </div>
              </section>
            );
          }

          case 'credentials': {
            // Every badge must be backed by the provider's own profile data — nothing is assumed.
            const badges: { icon: any; label: string }[] = [];
            (profile?.certifications || []).filter(Boolean).forEach((c: string) => badges.push({ icon: Shield, label: c }));
            if (profile?.yearsExperience) badges.push({ icon: Clock, label: `${profile.yearsExperience}+ Years Experience` });
            if (profile?.states?.length) {
              const st = profile.states.filter(Boolean);
              badges.push({ icon: MapPin, label: st.length === 1 ? `Licensed in ${stateName(st[0])}` : `Licensed in ${st.length} States` });
            }
            if (profile?.insurances?.length) {
              const ins = profile.insurances.filter(Boolean);
              const shown = ins.slice(0, 2).join(' & ');
              badges.push({ icon: CheckCircle2, label: ins.length > 2 ? `Accepts ${shown} + ${ins.length - 2} more` : `Accepts ${shown}` });
            }
            if (mentionsTelehealth) badges.push({ icon: MessageSquare, label: 'Telehealth Available' });
            if (!badges.length) return null;
            return (
              <section key="credentials" className="py-5 px-4 border-b" style={{ backgroundColor: `${color}04`, borderColor: `${color}14` }}>
                <div className="max-w-4xl mx-auto flex flex-wrap justify-center gap-x-7 gap-y-3 text-sm font-medium text-gray-700">
                  {badges.slice(0, 5).map((b, i) => {
                    const Icon = b.icon;
                    return (
                      <span key={i} className="flex items-center gap-1.5">
                        <Icon className="w-4 h-4" style={{ color }} /> {b.label}
                      </span>
                    );
                  })}
                </div>
              </section>
            );
          }

case 'about': {
            if (!settings?.aboutContent) return null;
            // Only show a photo the provider supplied — a stock image where a headshot is expected reads as filler.
            const photoSrc = settings?.providerPhotoUrl || settings?.heroImageUrl || null;
            const photoMeta = settings?.providerPhotoUrl ? providerMeta : heroMeta;
            const photoAlt = photoMeta?.alt || (settings?.providerPhotoUrl ? `${name} at ${practiceName}` : `Welcoming care at ${practiceName}`);
            const aboutHeading = providerName ? `About ${providerName}` : (profile?.practiceName ? `About ${profile.practiceName}` : 'About the Practice');
            const aboutText = (
              <>
                <h2 className="text-2xl sm:text-3xl font-bold mb-4" style={{ color }}>{aboutHeading}</h2>
                <div className="space-y-3">
                  {toParagraphs(settings.aboutContent).map((para: string, i: number) => (
                    <p key={i} className="text-gray-600 leading-relaxed">{para}</p>
                  ))}
                </div>
                {profile?.specialties?.length ? (
                  <div className="flex flex-wrap gap-2 mt-5">
                    {profile.specialties.map((s: string, i: number) => (
                      <span key={i} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm" style={{ backgroundColor: `${color}10`, color }}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> {s}
                      </span>
                    ))}
                  </div>
                ) : null}
              </>
            );
            const photoEl = (extra?: string) => (
              <div className={`relative aspect-[4/3] rounded-2xl overflow-hidden shadow-md bg-gray-100 ${extra || ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoSrc || ''} alt={photoAlt} className="absolute inset-0 w-full h-full" style={imageAdjustStyle(photoMeta)} />
              </div>
            );

            if (aboutVariant === 'text-only' || !photoSrc) {
              return (
                <section key="about" className="py-16 px-4">
                  <div className="max-w-3xl mx-auto">{aboutText}</div>
                </section>
              );
            }
            if (aboutVariant === 'stacked') {
              return (
                <section key="about" className="py-16 px-4">
                  <div className="max-w-3xl mx-auto space-y-8">
                    {photoEl()}
                    <div>{aboutText}</div>
                  </div>
                </section>
              );
            }
            return (
              <section key="about" className="py-16 px-4">
                <div className="max-w-5xl mx-auto grid md:grid-cols-5 gap-10 items-center">
                  <div className="md:col-span-2 order-first">{photoEl()}</div>
                  <div className="md:col-span-3">{aboutText}</div>
                </div>
              </section>
            );
          }

          case 'whatToExpect':
            return whatToExpect.length ? <WebsiteExpectSection key="whatToExpect" steps={whatToExpect} color={color} kit={kit} /> : null;

case 'services': {
            if (!servicesList.length && !settings?.servicesContent && !profile?.specialties?.length) return null;
            const items: Array<{ name: string; description?: string }> = servicesList.length > 0
              ? servicesList
              : servicesContentItems.map((item: string) => {
                  const idx = item.indexOf(':');
                  if (idx > 0 && idx < 40) return { name: item.slice(0, idx).trim(), description: item.slice(idx + 1).trim() };
                  return { name: item };
                });
            // Card treatment driven by the design kit.
            let cardClass = 'bg-white shadow-sm border';
            let cardStyleObj: React.CSSProperties = { borderColor: `${color}1A` };
            if (kit.cardStyle === 'accent-bar') { cardClass = 'bg-white shadow-sm border border-l-4'; cardStyleObj = { borderColor: `${color}14`, borderLeftColor: color }; }
            else if (kit.cardStyle === 'soft') { cardClass = 'shadow-sm'; cardStyleObj = { backgroundColor: `${color}0A` }; }
            else if (kit.cardStyle === 'lift') { cardClass = 'bg-white border shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'; cardStyleObj = { borderColor: `${color}1A` }; }
            else if (kit.cardStyle === 'outline') { cardClass = 'bg-white border'; cardStyleObj = { borderColor: `${color}2E` }; }
            // Name-only lists (e.g. "Anxiety, ADHD, Depression") read better as a tidy checklist than as heavy cards.
            const nameOnly = items.length >= 3 && items.every(s => !s.description);
            let servicesBody: React.ReactNode = null;
            if (items.length > 0) {
              if (nameOnly && servicesVariant !== 'compact') {
                servicesBody = (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-3xl mx-auto">
                    {items.map((s, i) => (
                      <div key={i} className={`flex items-center gap-3 px-4 py-3 ${kit.cardRadius} bg-white border`} style={{ borderColor: `${color}1A` }}>
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color }} />
                        <span className="text-sm font-medium text-gray-800">{s.name}</span>
                      </div>
                    ))}
                  </div>
                );
              } else if (servicesVariant === 'list') {
                servicesBody = (
                  <div className="max-w-2xl mx-auto space-y-3">
                    {items.map((s, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color }} />
                        <div>
                          <span className="font-medium text-gray-800">{s.name}</span>
                          {s.description && <span className="text-gray-600"> — {s.description}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              } else if (servicesVariant === 'compact') {
                servicesBody = (
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {items.map((s, i) => (
                      <span key={i} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium" style={{ backgroundColor: `${color}12`, color }}>
                        <CheckCircle2 className="w-4 h-4" /> {s.name}
                      </span>
                    ))}
                  </div>
                );
              } else {
                servicesBody = (
                  <div className="grid sm:grid-cols-2 gap-5">
                    {items.map((s, i) => (
                      <div key={i} className={`flex items-start gap-4 p-5 ${kit.cardRadius} ${cardClass}`} style={cardStyleObj}>
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}12` }}>
                          <CheckCircle2 className="w-5 h-5" style={{ color }} />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-800">{s.name}</h3>
                          {s.description && <p className="text-sm text-gray-600 mt-1 leading-relaxed">{s.description}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }
            }
            return (
              <section key="services" className="py-16 px-4" style={{ backgroundColor: `${color}05` }}>
                <div className="max-w-4xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="How We Help" title="Our Services" subtitle="Compassionate, evidence-based care tailored to you" align="center" />
                  {servicesBody}
                  {publishedServicePages.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-3 mt-8">
                      {publishedServicePages.map(sp => (
                        <a key={sp.slug} href={`/practice/${(settings as any).slug}/${sp.slug}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-white border hover:shadow-sm transition-shadow" style={{ borderColor: `${color}33`, color }}>
                          {sp.title} <span aria-hidden>→</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          }

          case 'testimonials':
            if (!testimonials.length) return null;
            return (
              <section key="testimonials" className="py-16 px-4">
                <div className="max-w-4xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="Patient Stories" title="What Patients Say" subtitle="Hear from people we've helped" align="center" />
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {testimonials.map((t, i) => (
                      <div key={i} className="bg-white rounded-xl shadow-sm border p-6 relative">
                        <div className="absolute -top-3 left-6 w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: color }}>
                          <Star className="w-4 h-4 text-white fill-white" />
                        </div>
                        <p className="text-sm text-gray-600 italic leading-relaxed mt-2">&ldquo;{t.quote}&rdquo;</p>
                        <div className="mt-4 flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: `${color}CC` }}>
                            {t.name.charAt(0).toUpperCase()}
                          </div>
                          <p className="text-sm font-medium text-gray-800">{t.name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'insurance':
            if (!profile?.insurances?.length) return null;
            return (
              <section key="insurance" className="py-16 px-4">
                <div className="max-w-4xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="Coverage" title="Insurance & Payment" subtitle="Plans currently accepted" align="center" />
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {profile.insurances.filter(Boolean).map((ins: string, i: number) => (
                      <span key={i} className={`inline-flex items-center gap-1.5 px-4 py-2 ${kit.btnRadius} text-sm font-medium bg-white border`} style={{ borderColor: `${color}2E`, color }}>
                        <CheckCircle2 className="w-4 h-4" /> {ins}
                      </span>
                    ))}
                  </div>
                  <p className="text-sm text-gray-500 text-center mt-6 max-w-xl mx-auto">Not sure about your coverage? <a href="#contact" className="font-medium hover:underline" style={{ color }}>Reach out</a> and we&apos;ll help you check your benefits before your first visit.</p>
                </div>
              </section>
            );

          case 'localNeed': {
            const sentence = (settings as any).localNeedSentence as string | undefined;
            if (!sentence) return null;
            const area = (settings as any).localNeedArea || locationLabel || 'your area';
            const source = (settings as any).localNeedSource || 'CDC PLACES · Census ACS';
            return (
              <section key="localNeed" className="py-16 px-4">
                <div className="max-w-3xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="Community Need" title="Care Where It's Needed" subtitle={`Mental health demand in ${area}`} align="center" />
                  <div className={`p-7 bg-white ${kit.cardRadius} shadow-sm border text-center`} style={{ borderColor: `${color}1F` }}>
                    <div className="inline-flex items-center justify-center w-11 h-11 rounded-full mb-4" style={{ backgroundColor: `${color}14`, color }}>
                      <MapPin className="w-5 h-5" />
                    </div>
                    <p className="text-lg sm:text-xl font-medium text-gray-800 leading-relaxed">{sentence}</p>
                    <p className="text-xs text-gray-400 mt-4">Source: {source}</p>
                  </div>
                </div>
              </section>
            );
          }

          case 'faq':
            if (!faqItems?.length) return null;
            return (
              <section key="faq" className="py-16 px-4" style={{ backgroundColor: `${color}05` }}>
                <div className="max-w-3xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="Good to Know" title="Frequently Asked Questions" align="center" />
                  <div className="space-y-4">
                    {faqItems.map((item: any, i: number) => variantOf(settings.sectionVariants, 'faq') === 'accordion' ? <details key={i} className={`p-5 bg-white ${kit.cardRadius} border`}><summary className="cursor-pointer font-semibold text-gray-800">{item.q || item.question}</summary><p className="mt-3 text-sm text-gray-600 leading-relaxed">{item.a || item.answer}</p></details> : (
                      <div key={i} className={`p-5 bg-white ${kit.cardRadius} shadow-sm border`} style={{ borderColor: `${color}12` }}>
                        <h3 className="font-semibold text-gray-800 mb-2">{item.q || item.question}</h3>
                        <p className="text-sm text-gray-600 leading-relaxed">{item.a || item.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );

          case 'booking': {
            const bookingUrl = (settings as any).bookingUrl || profile?.bookingLink;
            const embedUrl = (settings as any).bookingEmbedUrl;
            const useEmbed = (settings as any).bookingType === 'embed' && validEmbedUrl(embedUrl);
            if (!bookingUrl && !useEmbed) return null;
            return (
              <section key="booking" className="py-16 px-4" style={{ backgroundColor: `${color}08` }}>
                <div className={`${useEmbed ? 'max-w-4xl' : 'max-w-3xl'} mx-auto text-center`}>
                  <SectionTitle kit={kit} color={color} eyebrow="Scheduling" title="Book an Appointment" subtitle="Ready to take the next step? Pick a time that works for you." align="center" />
                  {useEmbed ? (
                    <div className="mt-6">
                      <div className={`relative w-full overflow-hidden ${kit.cardRadius} border bg-white shadow-sm`} style={{ borderColor: `${color}20` }}>
                        <iframe
                          src={embedUrl}
                          title="Appointment scheduling calendar"
                          loading="lazy"
                          className="w-full"
                          style={{ minHeight: 720, border: 0 }}
                          allow="payment"
                        />
                      </div>
                      {bookingUrl && (
                        <p className="text-xs text-gray-400 mt-3">
                          Calendar not loading?{' '}
                          <a href={bookingUrl} target="_blank" rel="noopener noreferrer" className="underline" style={{ color }}>Open our scheduling page</a>
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      <a
                        href={bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-8 py-4 rounded-lg text-white font-semibold text-lg shadow-lg hover:shadow-xl transition-all"
                        style={{ backgroundColor: color }}
                      >
                        <Calendar className="w-5 h-5" /> Schedule Now
                      </a>
                      <p className="text-xs text-gray-400 mt-3">You will be redirected to our secure scheduling platform</p>
                    </>
                  )}
                </div>
              </section>
            );
          }

          case 'contact':
            return <WebsiteContactSection key="contact" settings={settings} preview={preview} ownerPreview={ownerPreview} />;

          default:
            return null;
        }
        })();
        const __bg = __node && sectionId !== 'hero' ? resolveSectionBackground(settings?.sectionStyles?.[sectionId]) : null;
        const __styled = __bg ? (
          <div key={`bg-${sectionId}`} className={`pmh-bg relative ${__bg.dark ? 'pmh-on-dark' : ''}`} style={__bg.style}>
            {__bg.overlay && <div className="absolute inset-0" style={__bg.overlay} aria-hidden="true" />}
            <div className="pmh-bg-inner relative">{__node}</div>
          </div>
        ) : __node;
        const __vids = videoBlocksFor(sectionId);
        if (!__vids.length) return __styled;
        return (
          <Fragment key={`sec-${sectionId}`}>
            {__styled}
            <section className="py-12 px-4"><div className="max-w-4xl mx-auto space-y-8">{__vids.map((b) => <WebsiteVideoEmbed key={b.id} block={b} />)}</div></section>
          </Fragment>
        );
      })
      }
      {trailingVideos.length ? (
        <section className="py-12 px-4"><div className="max-w-4xl mx-auto space-y-8">{trailingVideos.map((b) => <WebsiteVideoEmbed key={b.id} block={b} />)}</div></section>
      ) : null}

      {architecture && !activePage && <section className={architectureStyles.pageJump} style={{ '--arch-accent': color } as React.CSSProperties}><h2>Explore your next step.</h2><div>{pages.filter(p => !p.parentId && p.kind !== 'home').map(p => <a key={p.id} href={pageAddress(basePath,p.slug)}>{p.title} →</a>)}</div></section>}
      {architecture && publishedServicePages.length > 0 && <section className={architectureStyles.pageJump}><h2>More from the practice</h2><div>{publishedServicePages.filter(p => !pages.some(a => a.slug === p.slug)).map(p => <a key={p.slug} href={pageAddress(basePath,p.slug)}>{p.title}</a>)}</div></section>}
      {architecture && <nav className={architectureStyles.pageFooter} aria-label="Website footer">{pages.filter(p => ['about','services','admissions','contact'].includes(p.kind)).map(p => <a href={pageAddress(basePath,p.slug)} key={p.id}>{p.title}</a>)}</nav>}
      <WebsiteClosingSections settings={activePage && architecture ? { ...settings, bookingUrl: bookingHref || pageAddress(basePath, pages.find(p => p.kind === 'contact')?.slug || '') } : settings} preview={preview} />
    </div>
  );
}


/** Shared lower-page presentation: editor and public page must use the same markup. */
export function WebsiteContactSection({ settings, preview = false, ownerPreview = false, editableContact }: {
  settings: SiteSettings; preview?: boolean;
  // ownerPreview = the member viewing THEIR OWN draft in the builder. Never set for the
  // public template gallery or a published site, so patients never see editor hints.
  ownerPreview?: boolean;
  editableContact?: { email: React.ReactNode; phone: React.ReactNode };
}) {
  const hasContact = !!(editableContact?.email || settings?.contactEmail || editableContact?.phone || settings?.contactPhone);
  const color = settings.primaryColor ?? '#6B46C1';
  const kit = getDesignKit(settings.designStyle);
  const profile = settings.user?.practiceProfile;
  const locationLabel = [profile?.serviceCities?.[0], profile?.states?.[0]].filter(Boolean).join(', ');
  const siteText = [settings.heroTitle, settings.heroSubtitle, settings.aboutContent, settings.servicesContent].map(cleanText).join(' ').toLowerCase();
  const mentionsTelehealth = /telehealth|virtual|video visit|online visit/.test(siteText);
  return (
<section data-testid="site-contact" className="py-16 px-4" id="contact">
                <div className="max-w-4xl mx-auto">
                  <SectionTitle kit={kit} color={color} eyebrow="Contact" title="Get in Touch" subtitle="Send a message and we'll get back to you soon" align="center" />
                  <div className={`grid gap-8 items-stretch ${variantOf(settings.sectionVariants, 'contact') === 'stacked' ? 'max-w-xl mx-auto' : 'md:grid-cols-2'}`}>
                    <ContactForm slug={(settings as any).slug} color={color} preview={preview} />
                    <div className="flex flex-col gap-6">
                      <div className={`flex-1 bg-gray-50 ${kit.cardRadius} p-6 space-y-4`}>
                        <h3 className="font-semibold text-lg" style={{ color }}>Contact Information</h3>
                        {ownerPreview && !hasContact && (
                          <div className="flex items-center gap-3 rounded-lg border border-dashed border-gray-300 bg-white/60 px-3 py-2.5 text-sm text-gray-500">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}10` }}>
                              <Mail className="w-5 h-5" style={{ color }} />
                            </div>
                            <span>Add a contact email or phone number so patients can reach you.</span>
                          </div>
                        )}
                        {(editableContact?.email || settings?.contactEmail) && (
                          <div className="flex items-center gap-3 text-gray-600">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
                              <Mail className="w-5 h-5" style={{ color }} />
                            </div>
                            {editableContact?.email ?? <a href={`mailto:${settings.contactEmail}`} className="text-sm hover:underline"><span suppressHydrationWarning>{settings.contactEmail}</span></a>}
                          </div>
                        )}
                        {(editableContact?.phone || settings?.contactPhone) && (
                          <div className="flex items-center gap-3 text-gray-600">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
                              <Phone className="w-5 h-5" style={{ color }} />
                            </div>
                            {editableContact?.phone ?? <a href={`tel:${settings.contactPhone}`} className="text-sm hover:underline"><span suppressHydrationWarning>{settings.contactPhone}</span></a>}
                          </div>
                        )}
                        {(locationLabel || profile?.zipCode) && (
                          <div className="flex items-center gap-3 text-gray-600">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
                              <MapPin className="w-5 h-5" style={{ color }} />
                            </div>
                            <div className="text-sm">
                              <p>{[locationLabel, profile?.zipCode].filter(Boolean).join(' ')}</p>
                              {profile?.states && profile.states.length > 1 && (
                                <p className="text-xs text-gray-500 mt-0.5">Licensed in {profile.states.map(stateName).join(', ')}</p>
                              )}
                            </div>
                          </div>
                        )}
                        {mentionsTelehealth && (
                          <div className="flex items-center gap-3 text-gray-600">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
                              <MessageSquare className="w-5 h-5" style={{ color }} />
                            </div>
                            <span className="text-sm">Telehealth appointments available</span>
                          </div>
                        )}
                        {profile?.insurances?.length ? (
                          <div className="flex items-start gap-3 text-gray-600">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
                              <CheckCircle2 className="w-5 h-5" style={{ color }} />
                            </div>
                            <span className="text-sm pt-2.5">Accepts {profile.insurances.filter(Boolean).join(', ')}</span>
                          </div>
                        ) : null}
                      </div>
                      {profile?.bookingLink && (
                        <a href={profile.bookingLink} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full px-6 py-3 rounded-lg text-white font-medium text-sm" style={{ backgroundColor: color }}>
                          <Calendar className="w-4 h-4" /> Schedule an Appointment
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </section>
  );
}

export function WebsiteClosingSections({ settings, preview = false }: { settings: SiteSettings; preview?: boolean }) {
  const color = settings.primaryColor ?? '#6B46C1';
  const kit = getDesignKit(settings.designStyle);
  const profile = settings.user?.practiceProfile;
  const practiceName = profile?.practiceName || displayProviderName(settings.user) || 'PMHNP Practice';
  const bookingHref = settings.bookingUrl || profile?.bookingLink || null;
  const ctaLabel = settings.ctaLabel || 'Schedule a Consultation';
  return <>
      {/* Closing CTA band */}
      <section data-testid="site-closing-cta" data-site-dark-band className="py-16 px-4" style={{ backgroundColor: color }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Ready to take the first step?</h2>
          <p className="text-white mt-3 max-w-xl mx-auto">You deserve care that truly sees you. Reach out today and let&apos;s find the right time to talk.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 mt-7">
            {bookingHref ? (
              <a href={bookingHref} target={bookingHref.startsWith('/') ? undefined : '_blank'} rel={bookingHref.startsWith('/') ? undefined : 'noopener noreferrer'} className={`inline-flex items-center justify-center gap-2 px-8 py-4 ${kit.btnRadius} font-semibold bg-white shadow-lg hover:shadow-xl transition-all`} style={{ color }}>
                <Calendar className="w-5 h-5" /> {ctaLabel}
              </a>
            ) : (
              <a href="#contact" className={`inline-flex items-center justify-center gap-2 px-8 py-4 ${kit.btnRadius} font-semibold bg-white shadow-lg hover:shadow-xl transition-all`} style={{ color }}>
                <Send className="w-5 h-5" /> {ctaLabel}
              </a>
            )}
            {settings?.contactPhone && (
              <a href={`tel:${settings.contactPhone}`} className={`inline-flex items-center justify-center gap-2 px-8 py-4 ${kit.btnRadius} font-semibold border-2 border-white/70 text-white hover:bg-white/10 transition-colors`}>
                <Phone className="w-5 h-5" /> Call <span suppressHydrationWarning>{settings.contactPhone}</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Patient feedback survey — only once the practice has connected its Google Business listing,
          so responses can route to a real review link. On a brand-new site it would just be noise. */}
      {profile?.googlePlaceId && (
        <NpsSurvey slug={(settings as any).slug} color={color} practiceName={practiceName} preview={preview} />
      )}

      {/* Footer */}
      <footer className="border-t py-6 px-4 text-center text-sm text-gray-400 space-y-1">
        <p>© 2026 {practiceName}. All rights reserved.</p>
        {!(settings as any).hideBuiltWith && (
          <p className="text-xs">
            Made with{' '}
            <a href="/practice-websites" target="_blank" rel="noopener noreferrer" className="font-medium hover:underline" style={{ color }}>
              NP Sprout
            </a>
          </p>
        )}
      </footer>
  </>;
}

export function WebsiteExpectSection({ steps, color, kit, children }: {
  steps: Array<{ title: React.ReactNode; description?: React.ReactNode }>; color: string; kit: DesignKit; children?: React.ReactNode;
}) {
  return <section className="py-16 px-4">
    <div className="max-w-4xl mx-auto">
      <SectionTitle kit={kit} color={color} eyebrow="The Process" title="What to Expect" subtitle="Your path to feeling better, step by step" align="center" />
      <div className="grid sm:grid-cols-3 gap-6">
        {steps.map((step, i) => <div key={i} className="relative text-center">
          <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 text-white font-bold text-lg shadow-md" style={{ backgroundColor: color }}>{i + 1}</div>
          <div className="font-semibold text-gray-800 mb-1.5">{step.title}</div>
          {step.description && <div className="text-sm text-gray-600 leading-relaxed">{step.description}</div>}
        </div>)}
      </div>
      {children}
    </div>
  </section>;
}

/* ─── Contact Form Component ─── */
function ContactForm({ slug, color, preview = false }: { slug: string; color: string; preview?: boolean }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', honeypot: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview) { setSubmitted(true); return; }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/website-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, ...form }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        const data = await res.json();
        setError(data.error || 'Something went wrong. Please try again.');
      }
    } catch {
      setError('Unable to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-8 text-center">
        <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-7 h-7 text-green-600" />
        </div>
        <h3 className="font-semibold text-lg text-green-800">Message Sent!</h3>
        <p className="text-sm text-green-700 mt-2">Thank you for reaching out. We'll get back to you as soon as possible.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-6 space-y-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <MessageSquare className="w-5 h-5" style={{ color }} />
        <h3 className="font-semibold" style={{ color }}>Send a Message</h3>
      </div>
      {/* Honeypot - hidden from real users */}
      <input
        type="text"
        name="website"
        value={form.honeypot}
        onChange={e => setForm(f => ({ ...f, honeypot: e.target.value }))}
        style={{ position: 'absolute', left: '-9999px', opacity: 0, height: 0 }}
        tabIndex={-1}
        autoComplete="off"
      />
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
        <input
          type="text"
          required
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none"
          style={{ focusRingColor: color } as any}
          placeholder="Your name"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none"
            placeholder="you@email.com"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
          <input
            type="tel"
            value={form.phone}
            onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none"
            placeholder="(555) 123-4567"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
        <textarea
          required
          rows={4}
          value={form.message}
          onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none resize-none"
          placeholder="How can we help you?"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-white font-medium text-sm transition-opacity disabled:opacity-60"
        style={{ backgroundColor: color }}
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        {submitting ? 'Sending...' : 'Send Message'}
      </button>
      <p className="text-[10px] text-gray-400 text-center">
        <Shield className="w-3 h-3 inline mr-1" />
        Your information is kept confidential and is never shared.
      </p>
    </form>
  );
}

/* ─── NPS Micro-Survey Component ─── */
function NpsSurvey({ slug, color, practiceName, preview = false }: { slug: string; color: string; practiceName: string; preview?: boolean }) {
  const [score, setScore] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ reviewUrl: string | null; isHighScore: boolean } | null>(null);

  const handleSubmit = async () => {
    if (score === null) return;
    if (preview) { setResult({ reviewUrl: null, isHighScore: score >= 9 }); return; }
    setSubmitting(true);
    try {
      const res = await fetch('/api/nps-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, score, feedback: feedback.trim(), name: name.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
      }
    } catch {
      // Silent
    } finally {
      setSubmitting(false);
    }
  };

  // Already submitted
  if (result) {
    return (
      <section className="py-12 px-4" style={{ backgroundColor: `${color}05` }}>
        <div className="max-w-lg mx-auto text-center">
          <>
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              {result.isHighScore ? <ThumbsUp className="w-7 h-7 text-green-600" /> : <CheckCircle2 className="w-7 h-7 text-blue-600" />}
            </div>
            <h3 className="font-semibold text-lg">
              {result.isHighScore ? 'Thank you for your kind words!' : 'Thank you for your feedback'}
            </h3>
            <p className="text-sm text-gray-600 mt-2 mb-4">
              {result.isHighScore
                ? 'We\'re glad you had a positive experience.'
                : 'Your feedback helps us improve. We take every response seriously.'}
            </p>
            {/* Google review link shown to ALL respondents regardless of score — FTC/Google compliant */}
            {result.reviewUrl && (
              <a
                href={result.reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-white font-medium text-sm"
                style={{ backgroundColor: color }}
              >
                <Star className="w-4 h-4" /> Leave a Google Review
              </a>
            )}
          </>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 px-4" style={{ backgroundColor: `${color}05` }}>
      <div className="max-w-lg mx-auto text-center">
        <h3 className="font-semibold text-lg mb-2" style={{ color }}>How was your experience?</h3>
        <p className="text-sm text-gray-500 mb-6">Your feedback helps {practiceName} provide better care</p>

        {/* Star Rating */}
        <div className="flex justify-center gap-2 mb-6">
          {[1, 2, 3, 4, 5].map(n => (
            <button
              key={n}
              onClick={() => setScore(n)}
              className="p-1 transition-transform hover:scale-110"
              type="button"
            >
              <Star
                className={`w-8 h-8 transition-colors ${score !== null && n <= score ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`}
              />
            </button>
          ))}
        </div>

        {/* Show feedback fields after scoring */}
        {score !== null && (
          <div className="space-y-3 text-left">
            {score <= 3 && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">What could we improve?</label>
                  <textarea
                    rows={3}
                    value={feedback}
                    onChange={e => setFeedback(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none resize-none"
                    placeholder="Your feedback is private and helps us improve..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Your name (optional)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:border-transparent outline-none"
                    placeholder="So we can follow up if needed"
                  />
                </div>
              </>
            )}
            <button
              onClick={handleSubmit}
              disabled={submitting || (score <= 3 && !feedback.trim())}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-white font-medium text-sm transition-opacity disabled:opacity-60"
              style={{ backgroundColor: color }}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {score >= 4 ? 'Submit Rating' : 'Send Feedback'}
            </button>
          </div>
        )}

        <p className="text-[10px] text-gray-400 mt-4">
          <Shield className="w-3 h-3 inline mr-1" />
          {score !== null && score <= 3 ? 'Your feedback is private and will only be seen by the provider.' : 'All responses are anonymous and confidential.'}
        </p>
      </div>
    </section>
  );
}