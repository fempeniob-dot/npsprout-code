'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PublicSiteView } from '@/components/public-site-view';

// A real viewport: responsive breakpoints follow the preview width, not the editor window.
export function WebsiteDraftPreview({ settings, mobile, pageSlug = '' }: { settings: any; mobile: boolean; pageSlug?: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const connect = () => {
    const doc = ref.current?.contentDocument;
    if (!doc) return;
    doc.head.querySelectorAll('[data-preview-style]').forEach(node => node.remove());
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach(node => {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.setAttribute('data-preview-style', 'true');
      doc.head.appendChild(clone);
    });
    doc.documentElement.style.colorScheme = 'light';
    doc.body.style.margin = '0';
    setBody(doc.body);
  };
  useEffect(() => { connect(); }, []);
  return <div className="wb-draft-preview mx-auto w-full overflow-hidden rounded-xl border bg-white shadow-sm" style={{ maxWidth: mobile ? 390 : undefined }}>
    <iframe ref={ref} title={mobile ? 'Mobile draft preview' : 'Desktop draft preview'} onLoad={connect} className="h-[75dvh] min-h-[420px] w-full border-0" />
    {body && (createPortal(<PublicSiteView key={pageSlug} settings={settings} preview ownerPreview pageSlug={pageSlug} /> as any, body) as any)}
  </div>;
}
