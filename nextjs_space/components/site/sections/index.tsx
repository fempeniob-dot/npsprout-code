import Image from 'next/image';
import Link from 'next/link';
import type { Section, SiteDocument } from '@/lib/site/schema';
import { curatedImage, CONTACT_DISCLAIMER } from '@/lib/site/atelier';
import { SiteContactForm } from './contact-form';

export interface SectionContext {
  doc: SiteDocument;
  slug: string;
  /** href for the primary call-to-action (booking link or contact page) */
  ctaHref: string;
  /** base path of the site, e.g. /practice/jane-doe */
  basePath: string;
  preview?: boolean;
}

/* ---------- shared primitives ---------- */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--at-accent)', fontFamily: 'var(--at-font-body)' }}>
      {children}
    </p>
  );
}

function Display({ as: Tag = 'h2', children, size = 'md', className = '' }: { as?: 'h1' | 'h2' | 'h3'; children: React.ReactNode; size?: 'xl' | 'lg' | 'md' | 'sm'; className?: string }) {
  const sizes = {
    xl: 'text-[2.6rem] leading-[1.05] sm:text-6xl sm:leading-[1.02] md:text-7xl',
    lg: 'text-3xl leading-tight sm:text-5xl sm:leading-[1.08]',
    md: 'text-2xl leading-snug sm:text-4xl sm:leading-[1.12]',
    sm: 'text-xl leading-snug sm:text-2xl',
  } as const;
  return (
    <Tag className={`font-light tracking-[-0.01em] ${sizes[size]} ${className}`} style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>
      {children}
    </Tag>
  );
}

function Prose({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`text-[1.05rem] leading-[1.7] ${className}`} style={{ color: 'var(--at-muted)' }}>
      {children}
    </p>
  );
}

export function AtelierButton({ href, children, variant = 'solid' }: { href: string; children: React.ReactNode; variant?: 'solid' | 'ghost' }) {
  const external = /^https?:/i.test(href);
  const cls = 'inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-medium transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2';
  const style =
    variant === 'solid'
      ? { backgroundColor: 'var(--at-accent)', color: 'var(--at-accent-ink)' }
      : { border: '1px solid var(--at-line)', color: 'var(--at-ink)', backgroundColor: 'transparent' };
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cls} style={style}>
      {children}
    </Link>
  );
}

function Band({ children, tone = 'plain', id }: { children: React.ReactNode; tone?: 'plain' | 'band' | 'tint'; id?: string }) {
  const bg = tone === 'band' ? 'var(--at-band)' : tone === 'tint' ? 'var(--at-tint)' : 'transparent';
  return (
    <section id={id} className="px-6 py-20 sm:px-10 sm:py-28 lg:py-32" style={{ backgroundColor: bg }}>
      <div className="mx-auto w-full max-w-6xl">{children}</div>
    </section>
  );
}

/* ---------- 1. hero ---------- */

function Hero({ s, ctx }: { s: Extract<Section, { kind: 'hero' }>; ctx: SectionContext }) {
  const { design } = ctx.doc;
  const photo = s.imageRole === 'provider' && design.providerPhotoUrl ? { src: design.providerPhotoUrl, alt: `${ctx.doc.meta.providerName}, ${ctx.doc.meta.credentials ?? 'nurse practitioner'}`, width: 1200, height: 1500 } : curatedImage(design.palette, s.imageRole);
  const secondaryHref = `${ctx.basePath}/contact`;

  if (design.heroLayout === 'split' && photo) {
    return (
      <section className="px-6 pt-14 pb-20 sm:px-10 sm:pt-20 sm:pb-28">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <div className="space-y-7">
            {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
            <Display as="h1" size="xl">{s.headline}</Display>
            <Prose className="max-w-[52ch] text-lg">{s.subheadline}</Prose>
            <div className="flex flex-wrap gap-3 pt-2">
              <AtelierButton href={ctx.ctaHref}>{s.primaryCta}</AtelierButton>
              {s.secondaryCta && <AtelierButton href={secondaryHref} variant="ghost">{s.secondaryCta}</AtelierButton>}
            </div>
          </div>
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2rem]" style={{ backgroundColor: 'var(--at-band)' }}>
            <Image src={photo.src} alt={photo.alt} fill priority sizes="(max-width: 1024px) 100vw, 45vw" className="object-cover" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="px-6 pt-16 pb-16 sm:px-10 sm:pt-24 sm:pb-20">
      <div className="mx-auto w-full max-w-6xl">
        <div className="max-w-4xl space-y-7">
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          <Display as="h1" size="xl">{s.headline}</Display>
          <Prose className="max-w-[56ch] text-lg">{s.subheadline}</Prose>
          <div className="flex flex-wrap gap-3 pt-2">
            <AtelierButton href={ctx.ctaHref}>{s.primaryCta}</AtelierButton>
            {s.secondaryCta && <AtelierButton href={secondaryHref} variant="ghost">{s.secondaryCta}</AtelierButton>}
          </div>
        </div>
        {photo && (
          <div className="relative mt-14 aspect-[16/7] w-full overflow-hidden rounded-[2rem]" style={{ backgroundColor: 'var(--at-band)' }}>
            <Image src={photo.src} alt={photo.alt} fill priority sizes="100vw" className="object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- 2. intro ---------- */

function Intro({ s }: { s: Extract<Section, { kind: 'intro' }> }) {
  return (
    <Band>
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <Display size="md">{s.headline}</Display>
        <Prose className="max-w-[60ch] text-lg">{s.body}</Prose>
      </div>
    </Band>
  );
}

/* ---------- 3. services ---------- */

function Services({ s, ctx }: { s: Extract<Section, { kind: 'services' }>; ctx: SectionContext }) {
  const pageSlugs = new Set(ctx.doc.pages.map((p) => p.slug));
  return (
    <Band tone="band">
      <div className="mb-14 max-w-2xl space-y-4">
        <Display size="lg">{s.headline}</Display>
        {s.lead && <Prose>{s.lead}</Prose>}
      </div>
      <div className="grid gap-px overflow-hidden rounded-[1.5rem] sm:grid-cols-2 lg:grid-cols-3" style={{ backgroundColor: 'var(--at-line)' }}>
        {s.items.map((item, i) => {
          const linked = item.pageSlug && pageSlugs.has(item.pageSlug);
          const inner = (
            <>
              <span className="text-xs tabular-nums" style={{ color: 'var(--at-muted)' }}>{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-6 text-xl" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>{item.title}</h3>
              <p className="mt-3 text-[0.95rem] leading-relaxed" style={{ color: 'var(--at-muted)' }}>{item.description}</p>
              {linked && <span className="mt-6 inline-block text-sm font-medium" style={{ color: 'var(--at-accent)' }}>Read more →</span>}
            </>
          );
          const cls = 'flex flex-col p-8 sm:p-10 transition-colors';
          return linked ? (
            <Link key={i} href={`${ctx.basePath}/${item.pageSlug}`} className={`${cls} hover:opacity-95`} style={{ backgroundColor: 'var(--at-surface)' }}>
              {inner}
            </Link>
          ) : (
            <div key={i} className={cls} style={{ backgroundColor: 'var(--at-surface)' }}>
              {inner}
            </div>
          );
        })}
      </div>
    </Band>
  );
}

/* ---------- 4. approach ---------- */

function Approach({ s }: { s: Extract<Section, { kind: 'approach' }> }) {
  return (
    <Band>
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Display size="lg">{s.headline}</Display>
        </div>
        <ol className="divide-y" style={{ borderColor: 'var(--at-line)' }}>
          {s.steps.map((step, i) => (
            <li key={i} className="grid gap-4 py-8 sm:grid-cols-[3rem_1fr] first:pt-0" style={{ borderColor: 'var(--at-line)' }}>
              <span className="text-2xl font-light" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-accent)' }}>{i + 1}</span>
              <div>
                <h3 className="text-xl" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>{step.title}</h3>
                <p className="mt-2 max-w-[56ch] leading-relaxed" style={{ color: 'var(--at-muted)' }}>{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Band>
  );
}

/* ---------- 5. about ---------- */

function About({ s, ctx }: { s: Extract<Section, { kind: 'about' }>; ctx: SectionContext }) {
  const photo = ctx.doc.design.providerPhotoUrl;
  return (
    <Band tone="tint">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="space-y-6">
          {photo && (
            <div className="relative aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2rem]" style={{ backgroundColor: 'var(--at-band)' }}>
              <Image src={photo} alt={`${ctx.doc.meta.providerName}${ctx.doc.meta.credentials ? `, ${ctx.doc.meta.credentials}` : ''}`} fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
            </div>
          )}
          <Display size="lg">{s.headline}</Display>
          {s.credentialsLine && <p className="text-sm font-medium tracking-wide" style={{ color: 'var(--at-accent)' }}>{s.credentialsLine}</p>}
        </div>
        <div className="space-y-6">
          {s.paragraphs.map((p, i) => (
            <Prose key={i} className="max-w-[62ch]">{p}</Prose>
          ))}
        </div>
      </div>
    </Band>
  );
}

/* ---------- 6. trust ---------- */

function Trust({ s }: { s: Extract<Section, { kind: 'trust' }> }) {
  return (
    <Band>
      <Display size="lg" className="max-w-2xl">{s.headline}</Display>
      <dl className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        {s.points.map((pt, i) => (
          <div key={i} className="border-t pt-6" style={{ borderColor: 'var(--at-line)' }}>
            <dt className="text-lg" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>{pt.title}</dt>
            <dd className="mt-2 text-[0.95rem] leading-relaxed" style={{ color: 'var(--at-muted)' }}>{pt.description}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

/* ---------- 7. faq ---------- */

function Faq({ s }: { s: Extract<Section, { kind: 'faq' }> }) {
  return (
    <Band tone="band">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <Display size="lg">{s.headline}</Display>
        <div className="divide-y" style={{ borderColor: 'var(--at-line)' }}>
          {s.items.map((item, i) => (
            <details key={i} className="group py-5" style={{ borderColor: 'var(--at-line)' }}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>
                <span>{item.question}</span>
                <span aria-hidden className="mt-1 text-xl leading-none transition-transform group-open:rotate-45" style={{ color: 'var(--at-accent)' }}>+</span>
              </summary>
              <p className="mt-3 max-w-[60ch] leading-relaxed" style={{ color: 'var(--at-muted)' }}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </Band>
  );
}

/* ---------- 8. testimonials (real, member-entered only) ---------- */

function Testimonials({ s }: { s: Extract<Section, { kind: 'testimonials' }> }) {
  return (
    <Band>
      <Display size="lg" className="max-w-2xl">{s.headline}</Display>
      <div className="mt-14 grid gap-8 md:grid-cols-2">
        {s.items.map((t, i) => (
          <figure key={i} className="rounded-[1.5rem] p-8 sm:p-10" style={{ backgroundColor: 'var(--at-surface)', border: '1px solid var(--at-line)' }}>
            <blockquote className="text-xl leading-snug" style={{ fontFamily: 'var(--at-font-display)', color: 'var(--at-ink)' }}>“{t.quote}”</blockquote>
            <figcaption className="mt-6 text-sm" style={{ color: 'var(--at-muted)' }}>
              <span className="font-medium" style={{ color: 'var(--at-ink)' }}>{t.name}</span>
              {t.context && <span> · {t.context}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </Band>
  );
}

/* ---------- 9. cta ---------- */

function Cta({ s, ctx }: { s: Extract<Section, { kind: 'cta' }>; ctx: SectionContext }) {
  return (
    <section className="px-6 py-20 sm:px-10 sm:py-28">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-8 rounded-[2rem] px-8 py-14 sm:px-14 sm:py-20 lg:flex-row lg:items-center lg:justify-between" style={{ backgroundColor: 'var(--at-ink)', color: 'var(--at-bg)' }}>
        <div className="max-w-2xl space-y-4">
          <h2 className="text-3xl font-light leading-tight sm:text-5xl" style={{ fontFamily: 'var(--at-font-display)' }}>{s.headline}</h2>
          {s.body && <p className="text-lg opacity-80">{s.body}</p>}
        </div>
        <a
          href={ctx.ctaHref}
          {...(/^https?:/i.test(ctx.ctaHref) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="inline-flex shrink-0 items-center rounded-full px-7 py-3.5 text-sm font-medium transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--at-bg)', color: 'var(--at-ink)' }}
        >
          {s.buttonLabel}
        </a>
      </div>
    </section>
  );
}

/* ---------- 10. contact ---------- */

function Contact({ s, ctx }: { s: Extract<Section, { kind: 'contact' }>; ctx: SectionContext }) {
  const m = ctx.doc.meta;
  return (
    <Band tone="band" id="contact">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="space-y-8">
          <Display size="lg">{s.headline}</Display>
          {s.body && <Prose className="max-w-[50ch]">{s.body}</Prose>}
          <dl className="space-y-4 text-[0.95rem]">
            {m.phone && (
              <div>
                <dt className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--at-muted)' }}>Phone</dt>
                <dd className="mt-1"><a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`} className="underline-offset-4 hover:underline" style={{ color: 'var(--at-ink)' }}>{m.phone}</a></dd>
              </div>
            )}
            {m.email && (
              <div>
                <dt className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--at-muted)' }}>Email</dt>
                <dd className="mt-1"><a href={`mailto:${m.email}`} className="underline-offset-4 hover:underline" style={{ color: 'var(--at-ink)' }} suppressHydrationWarning>{m.email}</a></dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--at-muted)' }}>Location</dt>
              <dd className="mt-1" style={{ color: 'var(--at-ink)' }}>
                {m.careModel === 'telehealth' ? 'Telehealth' : m.city}{m.state ? `, ${m.state}` : ''}
                {m.careModel !== 'in-person' && m.telehealthStates.length > 0 && (
                  <span className="block text-sm" style={{ color: 'var(--at-muted)' }}>Telehealth in {m.telehealthStates.join(', ')}</span>
                )}
              </dd>
            </div>
            {m.bookingUrl && (
              <div className="pt-2">
                <AtelierButton href={m.bookingUrl}>Book an appointment</AtelierButton>
              </div>
            )}
          </dl>
        </div>
        {s.showForm && (
          <div>
            <SiteContactForm slug={ctx.slug} preview={ctx.preview} />
            <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--at-muted)' }}>{CONTACT_DISCLAIMER}</p>
          </div>
        )}
      </div>
    </Band>
  );
}

/* ---------- dispatcher ---------- */

export function renderSection(section: Section, ctx: SectionContext, key: React.Key) {
  switch (section.kind) {
    case 'hero':
      return <Hero key={key} s={section} ctx={ctx} />;
    case 'intro':
      return <Intro key={key} s={section} />;
    case 'services':
      return <Services key={key} s={section} ctx={ctx} />;
    case 'approach':
      return <Approach key={key} s={section} />;
    case 'about':
      return <About key={key} s={section} ctx={ctx} />;
    case 'trust':
      return <Trust key={key} s={section} />;
    case 'faq':
      return <Faq key={key} s={section} />;
    case 'testimonials':
      return <Testimonials key={key} s={section} />;
    case 'cta':
      return <Cta key={key} s={section} ctx={ctx} />;
    case 'contact':
      return <Contact key={key} s={section} ctx={ctx} />;
    default:
      return null;
  }
}
