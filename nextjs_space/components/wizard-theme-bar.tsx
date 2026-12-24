'use client';

// Persistent "Your theme" bar shown on every step of the 3-step website journey.
// The theme picked first stays selected; members can keep it, change it in place
// (without leaving the step), open the full preview, or start blank instead.

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Check, Eye, FilePlus, Lock, Palette } from 'lucide-react';
import { GALLERY_TEMPLATES, type GalleryTemplate } from '@/lib/website-template-gallery';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import type { PreviewPersonalization } from '@/lib/template-preview-settings';

interface ThemeBarProps {
  template: GalleryTemplate;
  personalize: PreviewPersonalization;
  canUsePremium: boolean;
  onPreview: (template: GalleryTemplate) => void;
  onChange: (template: GalleryTemplate) => void;
  onStartBlank: () => void;
}

export function WizardThemeBar({ template, personalize, canUsePremium, onPreview, onChange, onStartBlank }: ThemeBarProps) {
  const [picking, setPicking] = useState(false);

  return (
    <>
      <div
        className="flex flex-col gap-3 rounded-2xl border bg-white/90 p-3 shadow-sm sm:flex-row sm:items-center"
        style={{ borderColor: `${template.primaryColor}33` }}
        data-testid="wizard-theme-bar"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* div, not <button>: the thumbnail renders form buttons (nested buttons break hydration) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onPreview(template)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPreview(template); } }}
            className="relative h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]"
            aria-label={`Full preview of ${template.name}`}
          >
            <div aria-hidden="true" className="pointer-events-none h-full">
              <TemplatePreviewFrame template={template} mode="thumb" personalize={personalize} className="h-full" />
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your theme</p>
            <p className="flex items-center gap-1.5 truncate font-semibold">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: template.primaryColor }} />
              {template.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">{template.tagline} · kept for every step</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => onPreview(template)} data-testid="wizard-theme-preview">
            <Eye className="h-3.5 w-3.5" /> Full preview
          </Button>
          <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => setPicking(true)} data-testid="wizard-theme-change">
            <Palette className="h-3.5 w-3.5" /> Change or keep
          </Button>
          <Button type="button" size="sm" variant="ghost" className="gap-1.5 text-muted-foreground" onClick={onStartBlank} data-testid="wizard-start-blank">
            <FilePlus className="h-3.5 w-3.5" /> Start blank instead
          </Button>
        </div>
      </div>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="max-h-[88vh] w-[95vw] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Change or keep your theme</DialogTitle>
            <DialogDescription>
              You&apos;re using <span className="font-semibold text-foreground">{template.name}</span>. Switching keeps every answer you&apos;ve given and returns you to the same step.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GALLERY_TEMPLATES.map(t => {
              const current = t.id === template.id;
              const locked = !!t.premium && !canUsePremium;
              return (
                <div
                  key={t.id}
                  className={`overflow-hidden rounded-xl border-2 bg-card transition ${current ? 'shadow-md' : 'hover:shadow-sm'}`}
                  style={{ borderColor: current ? t.primaryColor : 'rgba(0,0,0,0.08)' }}
                >
                  <div aria-hidden="true" className="pointer-events-none relative h-28 overflow-hidden bg-slate-100">
                    <TemplatePreviewFrame template={t} mode="thumb" personalize={personalize} className="h-full" />
                  </div>
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-semibold">{t.name}</h3>
                      {current && (
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ backgroundColor: t.primaryColor }}>Current</span>
                      )}
                      {!current && locked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground"><Lock className="h-3 w-3" /> Premium</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs" style={{ color: t.primaryColor }}>{t.tagline}</p>
                    <div className="mt-3 flex gap-2">
                      {current ? (
                        <Button type="button" size="sm" className="flex-1 gap-1.5" style={{ backgroundColor: t.primaryColor }} onClick={() => setPicking(false)}>
                          <Check className="h-3.5 w-3.5" /> Keep this theme
                        </Button>
                      ) : locked ? (
                        <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => { setPicking(false); onPreview(t); }}>
                          Explore premium
                        </Button>
                      ) : (
                        <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => { setPicking(false); onChange(t); }}>
                          Switch to this
                        </Button>
                      )}
                      <Button type="button" size="sm" variant="ghost" className="gap-1" onClick={() => { setPicking(false); onPreview(t); }} aria-label={`Preview ${t.name}`}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
