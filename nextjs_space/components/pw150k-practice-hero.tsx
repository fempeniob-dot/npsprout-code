'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { getPw150kDesign } from '@/lib/website-pw150k-designs';
import { imageAdjustStyle, type ImageMeta } from '@/lib/website-section-styles';
import styles from './pw150k-practice.module.css';

// Hero for the Premium Web 150K editorial template family. One component, six
// layout families — CSS keyed on data-pw-hero / the design id class does the
// per-template work. Motion is QUIET and entrance-only, skipped entirely under
// prefers-reduced-motion or when IntersectionObserver is unavailable, so the
// page is fully readable with zero JS.
export function Pw150kPracticeHero({ design, color, image, practiceName, title, subtitle, actions, imageControl, meta }: {
  design: string; color: string; image?: string | null; practiceName: string;
  title: ReactNode; subtitle: ReactNode; actions: ReactNode; imageControl?: ReactNode;
  meta?: ImageMeta | null;
}) {
  const definition = getPw150kDesign(design)!;
  const root = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const element = root.current;
    const win = element?.ownerDocument.defaultView;
    if (!element || !win || win.matchMedia('(prefers-reduced-motion: reduce)').matches || !win.IntersectionObserver) return;
    const observer = new win.IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      element.querySelectorAll<HTMLElement>('[data-entrance]').forEach((item, index) => {
        item.animate([{ transform: 'translateY(18px)', opacity: 0.6 }, { transform: 'translateY(0)', opacity: 1 }], {
          duration: 720, delay: index * 60, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'both',
        });
      });
      element.querySelectorAll<HTMLElement>('[data-draw]').forEach(item => {
        item.animate([{ opacity: 0.2, transform: 'scaleX(0.2)' }, { opacity: 1, transform: 'scaleX(1)' }], {
          duration: 820, delay: 220, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'both',
        });
      });
      const route = element.querySelector<SVGPathElement>('[data-route]');
      if (route && typeof route.getTotalLength === 'function') {
        const len = route.getTotalLength();
        route.style.strokeDasharray = String(len);
        route.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], {
          duration: 1100, delay: 260, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'both',
        });
      }
      observer.disconnect();
    }, { threshold: 0.12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [design]);

  const tokens = definition.tokens;
  const styleVars = {
    '--pw-bg': tokens.bg, '--pw-surface': tokens.surface, '--pw-ink': tokens.ink, '--pw-ink2': tokens.ink2,
    '--pw-accent': tokens.accent, '--pw-accent-ink': tokens.accentInk, '--pw-dark': tokens.dark, '--pw-on-dark': tokens.onDark,
    '--pw-site': color,
  } as CSSProperties;

  const photo = (
    <div className={styles.photo}>
      {image && failed !== image
        ? <Image src={image} alt={`Interior imagery for ${practiceName}`} fill sizes="(max-width: 700px) 100vw, 55vw" className="object-cover" style={imageAdjustStyle(meta)} onError={() => setFailed(image)} />
        : <div className={styles.photoFallback} aria-hidden="true" />}
    </div>
  );

  return (
    <section ref={root} data-pw-hero data-pw-hero-kind={definition.hero} className={`${styles.hero} ${styles[definition.id]}`} style={styleVars}>
      <div className={styles.inner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow} data-entrance><span>{practiceName}</span><span>Mental health care</span></p>
          <div className={styles.title} data-entrance>{title}</div>
          <div className={styles.subtitle} data-entrance>{subtitle}</div>
          <div className={styles.actions} data-entrance>{actions}</div>

          {definition.hero === 'ledger' && (
            <dl className={styles.ledgerRows} aria-hidden="true">
              <div data-draw><dt>Focus</dt><dd>Psychiatric care</dd></div>
              <div data-draw><dt>New inquiries</dt><dd>Welcome</dd></div>
              <div data-draw><dt>Next step</dt><dd>A short conversation</dd></div>
            </dl>
          )}

          {definition.hero === 'route' && (
            <div className={styles.route} aria-hidden="true">
              <svg viewBox="0 0 320 40" preserveAspectRatio="none" className={styles.routeSvg}>
                <path data-route d="M8 20 C 90 2, 150 38, 220 20 S 300 8, 312 20" fill="none" stroke="var(--pw-accent)" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <ul><li>Reach out</li><li>Talk it through</li><li>First visit</li></ul>
            </div>
          )}
        </div>

        <div className={`${styles.visual} wb-img-slot`} data-entrance>
          {photo}
          {imageControl && <div className={styles.imageControl}>{imageControl}</div>}
          <div className={styles.caption}>
            <span className={styles.captionMark} aria-hidden="true" />
            <div>
              <span className={styles.captionLabel}>A thoughtful next step</span>
              <p>Begin with a conversation.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
