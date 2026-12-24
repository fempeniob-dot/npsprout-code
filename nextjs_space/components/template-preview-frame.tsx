'use client';

// Renders a real, faithful preview of a gallery template by feeding a synthetic
// settings object through the SAME <PublicSiteView> engine patients see, scaled to fit.
//
// modes:
//   'thumb'   — fixed-height crop of the top of the site (for gallery cards)
//   'desktop' — full-page, width-fit, vertically scrollable (for the preview modal)
//   'mobile'  — full-page rendered at phone width inside the modal

import { useEffect, useRef, useState } from 'react';
import { PublicSiteView } from '@/components/public-site-view';
import { buildPreviewSettings, type PreviewPersonalization } from '@/lib/template-preview-settings';
import type { GalleryTemplate } from '@/lib/website-template-gallery';
import { cn } from '@/lib/utils';

const BASE_DESKTOP = 1280;
const BASE_MOBILE = 390;

interface FrameProps {
  template: GalleryTemplate;
  mode?: 'thumb' | 'desktop' | 'mobile';
  personalize?: PreviewPersonalization;
  className?: string;
  pageSlug?: string;
  onNavigate?: (slug: string) => void;
}

export function TemplatePreviewFrame({ template, mode = 'thumb', personalize, className, pageSlug = '', onNavigate }: FrameProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [fullHeight, setFullHeight] = useState(0);

  const baseWidth = mode === 'mobile' ? BASE_MOBILE : BASE_DESKTOP;
  const fitHeight = mode !== 'thumb'; // full pages get a computed height so they scroll naturally

  const settings = buildPreviewSettings(template, personalize);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const update = () => {
      const w = outer.clientWidth;
      if (!w) return;
      const s = w / baseWidth;
      setScale(s);
      if (fitHeight) setFullHeight(inner.offsetHeight * s);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(outer);
    ro.observe(inner);
    // Re-measure shortly after mount for late-loading images/fonts
    const t = setTimeout(update, 250);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [baseWidth, fitHeight, template.id]);

  return (
    <div
      ref={outerRef}
      className={cn('relative w-full overflow-hidden', className)}
      style={fitHeight && fullHeight ? { height: fullHeight } : undefined}
      aria-hidden={mode === 'thumb' ? true : undefined}
    >
      <div
        ref={innerRef}
        style={{
          width: baseWidth,
          transform: scale ? `scale(${scale})` : undefined,
          transformOrigin: 'top left',
          // Hide until scale is measured to avoid a flash of the full-size render
          visibility: scale ? 'visible' : 'hidden',
        }}
        className={mode === 'thumb' ? 'pointer-events-none select-none' : undefined}
      >
        <PublicSiteView key={template.id} settings={settings as any} preview pageSlug={pageSlug} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
