'use client';

import Image from 'next/image';
import { ReferencePracticeHero } from './reference-practice-hero';
import { getReferenceDesign } from '@/lib/website-reference-designs';
import { GlassPracticeHero } from './glass-practice-hero';
import { Pw150kPracticeHero } from './pw150k-practice-hero';
import { getGlassDesign } from '@/lib/website-glass-designs';
import { getPw150kDesign } from '@/lib/website-pw150k-designs';
import { useState, type ReactNode } from 'react';
import { imageAdjustStyle, type ImageMeta } from '@/lib/website-section-styles';
import styles from './premium-practice-hero.module.css';

export function PremiumPracticeHero({ design, color, image, practiceName, title, subtitle, actions, imageControl, caption, meta }: {
  design: string; color: string; image?: string | null; practiceName: string;
  title: ReactNode; subtitle: ReactNode; actions: ReactNode; imageControl?: ReactNode;
  /** Caption under the photo. undefined = default text, '' = hidden. */
  caption?: ReactNode;
  meta?: ImageMeta | null;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const variant = design.replace('premium-', '');
  if (getReferenceDesign(design)) return <ReferencePracticeHero design={design} color={color} image={image} practiceName={practiceName} title={title} subtitle={subtitle} actions={actions} imageControl={imageControl} caption={caption} meta={meta} />;
  if (getPw150kDesign(design)) return <Pw150kPracticeHero design={design} color={color} image={image} practiceName={practiceName} title={title} subtitle={subtitle} actions={actions} imageControl={imageControl} meta={meta} />;
  if (getGlassDesign(design)) return <GlassPracticeHero design={design} color={color} image={image} practiceName={practiceName} title={title} subtitle={subtitle} actions={actions} imageControl={imageControl} meta={meta} />;
  return <section className={`${styles.hero} ${styles[variant] || ''}`} style={{ '--practice-color': color } as React.CSSProperties}>
    <div className={styles.inner}>
      <div className={styles.copy}>
        <p className={styles.eyebrow} title="Set by the design template">{practiceName} <span aria-hidden="true">/</span> Mental health care</p>
        <div className={styles.title}>{title}</div>
        <div className={styles.subtitle}>{subtitle}</div>
        <div className={styles.actions}>{actions}</div>
      </div>
      <div className={`${styles.visual} wb-img-slot`}>
        <div className={styles.image}>{image && image !== failedImage ? <Image src={image} alt={`Calm interior design for ${practiceName}`} fill sizes="(max-width: 700px) 100vw, 50vw" className="object-cover" style={imageAdjustStyle(meta)} onError={() => setFailedImage(image)} /> : <div className={styles.abstract} aria-hidden="true" />}</div>
        <div className={styles.imageControl}>{imageControl}</div>
        {caption !== '' && <span className={styles.caption}>{caption === undefined ? 'Space to be heard.' : caption}</span>}
      </div>
    </div>
  </section>;
}
