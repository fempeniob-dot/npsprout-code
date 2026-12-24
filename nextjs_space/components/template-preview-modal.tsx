'use client';

// Full-screen preview modal for a gallery template. Shows a real rendered preview
// (via <TemplatePreviewFrame>) with a desktop/mobile toggle and a "Start from this
// template" CTA. This is the honest, browsable preview experience.

import { useState, useEffect } from 'react';
import { buildPreviewSettings } from '@/lib/template-preview-settings';
import { visiblePages } from '@/lib/website-architecture';
import { useMobileScreen } from '@/hooks/use-mobile-screen';
import Link from 'next/link';
import { Dialog, DialogContent, DialogTitle }  from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import type { GalleryTemplate } from '@/lib/website-template-gallery';
import type { PreviewPersonalization } from '@/lib/template-preview-settings';
import { Monitor, Smartphone, ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PreviewModalProps {
  template: GalleryTemplate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect?: (template: GalleryTemplate) => void;
  personalize?: PreviewPersonalization;
  canUsePremium?: boolean;
  /** Label for the select CTA (defaults to "Use this template"). */
  selectLabel?: string;
}

export function TemplatePreviewModal({ template, open, onOpenChange, onSelect, personalize, canUsePremium = false, selectLabel = 'Use this template' }: PreviewModalProps) {
  const [chosenDevice, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [pageSlug, setPageSlug] = useState('');
  useEffect(() => { setPageSlug(''); }, [template?.id, open]);
  // Phones see the mobile preview only; tablets and desktops can switch.
  const isMobileScreen = useMobileScreen();
  const device = isMobileScreen ? 'mobile' : chosenDevice;

  if (!template) return null;
  const locked = !!template.premium && !canUsePremium;
  const pages = visiblePages(buildPreviewSettings(template, personalize).siteArchitecture);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl w-[95vw] h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b px-6 py-4 pr-14">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full ring-2 ring-white shadow"
                style={{ background: template.primaryColor }}
              />
              <DialogTitle className="font-display text-lg font-semibold text-slate-900 truncate">{template.name}{template.premium ? " · Premium" : ""}</DialogTitle>
            </div>
            <p className="mt-0.5 text-sm text-slate-500 truncate">{template.tagline}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Device toggle (desktop and tablet only) */}
            {!isMobileScreen && <div className="flex items-center rounded-lg border bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setDevice('desktop')}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition',
                  device === 'desktop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setDevice('mobile')}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition',
                  device === 'mobile' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                )}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>}
          </div>
        </div>

        <details className="border-b bg-white px-6 py-3 shrink-0">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">{pages.length}-page website · View architecture map</summary>
          <p className="mt-2 text-xs text-slate-500">Explore the actual pages using this map or the website menu. Sample content is for preview only.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 max-h-48 overflow-auto" aria-label="Template architecture map">
            {pages.filter(p => !p.parentId).map(root => <div key={root.id} className="border-l-2 border-slate-200 pl-3"><button type="button" onClick={() => setPageSlug(root.slug)} className={`text-left text-sm py-1 ${pageSlug === root.slug ? 'font-bold text-[#23864f]' : 'text-slate-800 hover:underline'}`}>{root.title}</button>{pages.filter(p => p.parentId === root.id).map(child => <button key={child.id} type="button" onClick={() => setPageSlug(child.slug)} className={`block text-left text-xs py-1 ${pageSlug === child.slug ? 'font-bold text-[#23864f]' : 'text-slate-500 hover:underline'}`}>↳ {child.title}</button>)}</div>)}
          </div>
        </details>
        {/* Preview body */}
        <div className="flex-1 overflow-y-auto bg-slate-100">
          {device === 'desktop' ? (
            <div className="mx-auto max-w-[1100px] p-4">
              <div className="overflow-hidden rounded-xl border bg-white shadow-xl">
                <TemplatePreviewFrame template={template} mode="desktop" personalize={personalize} pageSlug={pageSlug} onNavigate={setPageSlug} />
              </div>
            </div>
          ) : (
            <div className={isMobileScreen ? 'flex justify-center' : 'flex justify-center p-6'}>
              <div className={isMobileScreen ? 'w-full overflow-hidden bg-white' : 'w-[390px] overflow-hidden rounded-[2rem] border-[10px] border-slate-900 bg-white shadow-2xl'}>
                <TemplatePreviewFrame template={template} mode="mobile" personalize={personalize} pageSlug={pageSlug} onNavigate={setPageSlug} />
              </div>
            </div>
          )}
        </div>

        {locked && <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-background px-6 py-4"><p className="text-sm">Included with Expanded on Starter and Pro. Preview freely; your current website is unchanged.</p><Button asChild><Link href="/settings?tab=subscription">Explore Expanded</Link></Button></div>}
        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t bg-white px-6 py-3">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-[#23864f]" />
            {personalize
              ? 'Personalized with your practice details — you can edit everything after.'
              : 'A real preview built with the same engine your patients will see.'}
          </p>
          {onSelect && !locked && (
            <Button
              onClick={() => onSelect(template)}
              className="bg-[#23864f] hover:bg-[#1c6d41] text-white"
            >
              {selectLabel}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
