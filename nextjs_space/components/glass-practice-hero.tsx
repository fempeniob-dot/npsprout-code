'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { getGlassDesign } from '@/lib/website-glass-designs';
import { imageAdjustStyle, type ImageMeta } from '@/lib/website-section-styles';
import styles from './glass-practice.module.css';

export function GlassPracticeHero({ design, color, image, practiceName, title, subtitle, actions, imageControl, meta }: {
  design: string; color: string; image?: string | null; practiceName: string;
  title: ReactNode; subtitle: ReactNode; actions: ReactNode; imageControl?: ReactNode;
  meta?: ImageMeta | null;
}) {
  const definition = getGlassDesign(design)!;
  const root = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    const element = root.current;
    const win = element?.ownerDocument.defaultView;
    if (!element || !win || win.matchMedia('(prefers-reduced-motion: reduce)').matches || !win.IntersectionObserver) return;
    // Entrance only once, with everything visible by default if JS is unavailable.
    const observer = new win.IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      element.querySelectorAll<HTMLElement>('[data-entrance]').forEach((item, index) => {
        item.animate([{ transform: 'translateY(18px)', opacity: 0.65 }, { transform: 'translateY(0)', opacity: 1 }], {
          duration: 650, delay: index * 90, easing: 'cubic-bezier(.2,.7,.2,1)',
        });
      });
      observer.disconnect();
    }, { threshold: 0.12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [design]);

  return <section ref={root} data-glass-hero className={`${styles.hero} ${styles[definition.id]}`} style={{ '--glass-ink': color } as CSSProperties}>
    <div className={styles.halo} aria-hidden="true" />
    <div className={styles.composition}>
      <div className={styles.copy} data-entrance>
        <p className={styles.eyebrow}>{practiceName}<span>Psychiatric care</span></p>
        <div className={styles.title}>{title}</div>
        <div className={styles.subtitle}>{subtitle}</div>
        <div className={styles.actions}>{actions}</div>
        <div className={styles.path}><span>Explore your options</span><span aria-hidden="true">/</span><span>Take the next step</span></div>
      </div>
      <div className={`${styles.visual} wb-img-slot`} data-entrance>
        <div className={styles.photo}>{image && failed !== image ? <Image src={image} alt={`Atmospheric consultation-room imagery for ${practiceName}`} fill sizes="(max-width: 700px) 100vw, 55vw" className="object-cover" style={imageAdjustStyle(meta)} onError={() => setFailed(image)} /> : <div className={styles.photoFallback} aria-hidden="true" />}</div>
        {imageControl && <div className={styles.imageControl}>{imageControl}</div>}
        <div className={styles.caption}><span className={styles.captionMark} aria-hidden="true" /><div><span className={styles.captionLabel}>A thoughtful next step</span><p>Begin with a conversation.</p></div></div>
      </div>
    </div>
  </section>;
}
