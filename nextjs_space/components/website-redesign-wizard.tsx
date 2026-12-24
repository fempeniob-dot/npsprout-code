'use client';

// Guided Rebuild — a DESIGN-ONLY, FULL-PAGE experience for providers who already
// have a built site.
//
// It is deliberately different from the first-time Guided Launch flow: there is NO
// questionnaire and NO content generation. All practice information (your words,
// services, contact, reviews, booking) is kept exactly as it is. Only the LOOK
// changes — colors, fonts and section layouts.
//
// Three calm steps:
//   1. Review content — confirm what is preserved (nothing is rewritten).
//   2. Pick style     — choose a feeling, a theme and (optionally) a main color.
//   3. Approve design — a final review of the refreshed look: apply it, or go
//                       back to start. No design-changing controls live here.

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, ArrowLeft, Check, RefreshCw, ShieldCheck, X, Monitor, Smartphone, Plus, ChevronDown, Pencil } from 'lucide-react';
import { GALLERY_TEMPLATES, getGalleryTemplate, type GalleryTemplate } from '@/lib/website-template-gallery';
import { WebsiteDraftPreview } from '@/components/website-draft-preview';
import { useMobileScreen } from '@/hooks/use-mobile-screen';
import {
  proposeDesign, designPatchFromTemplate, DESIGN_VIBES, type ProposedDesign,
} from '@/lib/website-design-proposer';

export interface RedesignPatch {
  theme: string;
  tone: string;
  primaryColor: string;
  fontPairing: string;
  designStyle: string;
  sectionVariants: Record<string, string>;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canUsePremium: boolean;
  currentPrimaryColor?: string;
  settings: any;
  /** Applies a design-only patch to the builder. Practice content is untouched. */
  onApply: (patch: RedesignPatch) => void;
  /** Opens the real content editor (Your page + interactive canvas) from Step 1, keeping the rebuild flow. */
  onEditContent?: () => void;
  /** Which step to open on (0=Content, 1=Style, 2=Design). Defaults to 0. */
  initialStep?: number;
}

// A short, friendly palette for “pick a main color” (plus the provider's current one).
const COLOR_SWATCHES = [
  '#4254e4', '#074469', '#0D7490', '#047857',
  '#6B46C1', '#B45309', '#334155', '#be123c',
];

// What a rebuild keeps untouched — shown on the Review content step.
const CONTENT_KEPT = [
  { title: 'Your words & headings', blurb: 'Every section’s text stays exactly as you wrote it.' },
  { title: 'Services & specialties', blurb: 'Your service list and descriptions are kept.' },
  { title: 'Contact & booking', blurb: 'Phone, email, address and booking links stay in place.' },
  { title: 'Reviews & testimonials', blurb: 'Patient reviews carry over untouched.' },
];

function toPatch(p: { theme: string; tone: string; primaryColor: string; fontPairing: string; designStyle: string; sectionVariants: Record<string, string> }): RedesignPatch {
  return {
    theme: p.theme, tone: p.tone, primaryColor: p.primaryColor,
    fontPairing: p.fontPairing, designStyle: p.designStyle, sectionVariants: p.sectionVariants,
  };
}

export function WebsiteRedesignWizard({ open, onOpenChange, canUsePremium, currentPrimaryColor, settings, onApply, onEditContent, initialStep }: Props) {
  const isMobile = useMobileScreen();
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState(0); // 0 = Review content, 1 = Pick style, 2 = Approve design
  const [vibe, setVibe] = useState<string>('');
  const [baseColor, setBaseColor] = useState<string>('');
  const [proposal, setProposal] = useState<ProposedDesign | null>(null);
  const [manualId, setManualId] = useState<string | null>(null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [showThemeGrid, setShowThemeGrid] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => setMounted(true), []);

  // Open on the requested step (e.g. jump straight to Style after editing content).
  useEffect(() => { if (open) setStep(initialStep ?? 0); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    setStep(0); setVibe(''); setBaseColor('');
    setProposal(null); setManualId(null); setDevice('desktop'); setShowThemeGrid(false); setConfirming(false);
  };
  const close = () => { onOpenChange(false); setTimeout(reset, 200); };

  // Lock the page behind the overlay + close on Escape.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep a live idea in sync with the chosen style, so the big preview is never empty.
  useEffect(() => {
    if (!open) return;
    setProposal(proposeDesign({ vibe: vibe || undefined, baseColor: baseColor || undefined, canPremium: canUsePremium }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vibe, baseColor]);

  const proposalPreview = useMemo<GalleryTemplate | null>(() => {
    if (!proposal) return null;
    const base = getGalleryTemplate(proposal.templateId);
    return base ? { ...base, ...proposal.patch } : null;
  }, [proposal]);

  const templatePool = useMemo(
    () => GALLERY_TEMPLATES.filter(t => canUsePremium || !t.premium),
    [canUsePremium],
  );

  // The template rendered in the big preview panel. A tapped theme (manualId) wins;
  // otherwise the vibe/color-driven proposal drives the preview.
  const shownTemplate = useMemo<GalleryTemplate | null>(() => {
    if (manualId) {
      const t = getGalleryTemplate(manualId);
      if (t) return t;
    }
    return proposalPreview || templatePool[0] || null;
  }, [manualId, proposalPreview, templatePool]);

  const applyProposal = () => {
    if (!proposal) return;
    onApply(toPatch(proposal.patch));
    close();
  };
  const applyManual = (id: string) => {
    const patch = designPatchFromTemplate(id);
    if (!patch) return;
    onApply(toPatch(patch));
    close();
  };
  // Confirm then apply the design shown on the final step.
  const confirmBuild = () => { setConfirming(false); approveDesign(); };

  // Approve whatever design is currently shown.
  const approveDesign = () => {
    if (manualId) { applyManual(manualId); return; }
    if (proposal) { applyProposal(); return; }
    const first = templatePool[0];
    if (first) applyManual(first.id);
  };

  // Picking a feeling or color re-derives the proposal, so clear any manually tapped theme.
  const chooseVibe = (id: string, on: boolean) => { setManualId(null); setVibe(on ? '' : id); };
  const chooseColor = (c: string) => { setManualId(null); setBaseColor(c); };

  if (!open || !mounted) return null;

  const effectiveDevice: 'desktop' | 'mobile' = isMobile ? 'mobile' : device;

  // Is the chosen color a free-form custom one (not a preset swatch / the current color)?
  const swatchSet = COLOR_SWATCHES.map(c => c.toLowerCase());
  const isCustomColor = !!baseColor
    && baseColor.toLowerCase() !== (currentPrimaryColor || '').toLowerCase()
    && !swatchSet.includes(baseColor.toLowerCase());

  const chosenName = shownTemplate?.name || 'Your refreshed look';
  const chosenTagline = manualId
    ? (shownTemplate?.tagline || '')
    : 'A fresh look proposed from your chosen feeling and colour.';

  /* ---------- left-rail step controls (shared by desktop + mobile) ---------- */
  const controls = (
    <div className="space-y-5">
      {/* STEP 1 — Review content */}
      {step === 0 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-[#14362a]">Review your content</h3>
            <p className="mt-1 text-xs text-muted-foreground">A rebuild only changes the look. Everything below stays exactly as you have it.</p>
          </div>
          <ul className="space-y-2">
            {CONTENT_KEPT.map(item => (
              <li key={item.title} className="flex items-start gap-2.5 rounded-xl border bg-white p-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: '#047857' }} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#14362a]">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">{item.blurb}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-2 rounded-lg bg-[#23864f0d] px-3 py-2 text-xs text-[#14362a]">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: '#047857' }} />
            Nothing here is rewritten — only colours, fonts and layout change.
          </p>

          {/* Secondary option: edit the actual content & sections before picking a style. */}
          {onEditContent && (
            <div className="mt-1 border-t pt-4">
              <button type="button" onClick={onEditContent}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#23864f] transition hover:bg-[#23864f08]">
                <Pencil className="h-4 w-4" /> Edit content &amp; sections
              </button>
              <p className="mt-1 text-center text-xs text-muted-foreground">Change your words, sections and images directly on your site, then come back to pick a style.</p>
            </div>
          )}
        </div>
      )}

      {/* STEP 2 — Pick style */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-[#14362a]">What feeling do you want?</h3>
            <div className="mt-2.5 grid gap-2">
              {DESIGN_VIBES.map(v => {
                const on = vibe === v.id;
                return (
                  <button key={v.id} type="button" onClick={() => chooseVibe(v.id, on)}
                    className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition ${on ? 'shadow-sm' : 'hover:bg-muted'}`}
                    style={on ? { borderColor: '#23864f', backgroundColor: '#23864f08' } : { borderColor: 'rgba(0,0,0,0.08)' }}>
                    <span className="text-xl" aria-hidden>{v.emoji}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#14362a]">{v.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{v.blurb}</span>
                    </span>
                    {on && <Check className="ml-auto h-4 w-4" style={{ color: '#23864f' }} />}
                  </button>
                );
              })}
            </div>
            {/* Expand/collapse list of themes — tapping one live-previews it on the real design in the main panel. */}
            <button type="button" onClick={() => setShowThemeGrid(v => !v)} aria-expanded={showThemeGrid}
              className="mt-3 flex w-full items-center gap-1.5 rounded-lg px-1 py-1.5 text-sm font-medium text-[#23864f] transition hover:bg-[#23864f08]">
              <span>Look for more themes</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showThemeGrid ? 'rotate-180' : ''}`} />
            </button>
            {showThemeGrid && (
              <div className="mt-1.5 rounded-xl border bg-muted/20 p-2">
                <p className="px-1 pb-1.5 text-xs text-muted-foreground">Tap a theme to preview it on your site, then <span className="font-medium text-[#14362a]">Use</span> to apply.</p>
                <div className="max-h-[340px] space-y-1 overflow-y-auto pr-0.5">
                  {templatePool.map(t => {
                    const on = manualId === t.id;
                    return (
                      <div key={t.id}
                        className={`flex items-center gap-2.5 rounded-lg border p-2 transition ${on ? 'border-[#23864f] bg-[#23864f08]' : 'border-transparent hover:bg-white'}`}>
                        <button type="button" onClick={() => setManualId(t.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                          <span className="relative h-9 w-9 shrink-0 rounded-lg" style={{ background: `linear-gradient(135deg, ${t.primaryColor}, ${t.primaryColor}22)` }}>
                            {t.premium && <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#23864f] text-[8px] font-bold text-white" title="Premium">P</span>}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[#14362a]">{t.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">{t.tagline}</span>
                          </span>
                        </button>
                        {on ? (
                          <Button size="sm" className="h-7 shrink-0 px-2.5 text-xs" style={{ backgroundColor: '#23864f' }} onClick={() => setStep(2)}>Next</Button>
                        ) : (
                          <span className="w-[48px] shrink-0" aria-hidden />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#14362a]">Main color <span className="font-normal text-muted-foreground">(optional)</span></h3>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {currentPrimaryColor && (
                <button type="button" onClick={() => chooseColor(currentPrimaryColor)} title="Your current color"
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium ${baseColor === currentPrimaryColor ? 'border-[#23864f] bg-[#23864f08]' : ''}`}>
                  <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: currentPrimaryColor }} /> Keep current
                </button>
              )}
              {COLOR_SWATCHES.map(c => (
                <button key={c} type="button" onClick={() => chooseColor(c)} aria-label={`Use ${c}`}
                  className="h-8 w-8 rounded-full border-2 transition"
                  style={{ backgroundColor: c, borderColor: baseColor === c ? '#14362a' : 'transparent', outline: baseColor === c ? '2px solid #23864f' : 'none', outlineOffset: 2 }} />
              ))}
              <label title="Pick your own color" aria-label="Pick your own color"
                className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition"
                style={{ background: 'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #06b6d4, #6366f1, #a855f7, #f43f5e)', borderColor: isCustomColor ? '#14362a' : 'transparent', outline: isCustomColor ? '2px solid #23864f' : 'none', outlineOffset: 2 }}>
                <Plus className="h-4 w-4 text-white drop-shadow" strokeWidth={3} />
                <input type="color" value={baseColor || '#4254e4'} onChange={e => chooseColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
              {baseColor && (
                <button type="button" onClick={() => setBaseColor('')} className="text-xs font-medium text-muted-foreground underline">Clear</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 3 — Approve design (review only, no design-changing controls) */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#14362a]">Approve your new design</h3>
            <p className="mt-1 text-xs text-muted-foreground">Here is your refreshed look. Take a final look on the right.</p>
          </div>
          <div className="rounded-xl border bg-white p-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 shrink-0 rounded-lg" style={{ background: `linear-gradient(135deg, ${shownTemplate?.primaryColor || '#4254e4'}, ${(shownTemplate?.primaryColor || '#4254e4')}22)` }} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#14362a]">{chosenName}</span>
                {chosenTagline && <span className="block truncate text-xs text-muted-foreground">{chosenTagline}</span>}
              </span>
            </div>
            {!manualId && !!proposal?.notes?.length && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {proposal.notes.map((n, i) => (
                  <span key={i} className="inline-flex items-center rounded-full border bg-white px-2.5 py-1 text-xs font-medium text-[#14362a]">{n}</span>
                ))}
              </div>
            )}
          </div>
          <p className="flex items-center gap-2 rounded-lg bg-[#23864f0d] px-3 py-2 text-xs text-[#14362a]">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: '#047857' }} />
            Your words, services, contact &amp; reviews stay. Only the look changes.
          </p>
          <p className="text-xs text-muted-foreground">Happy with it? Choose <span className="font-semibold text-[#14362a]">Build this design</span> and confirm. Not now? <span className="font-semibold text-[#14362a]">Skip</span> to keep your current look, or go <span className="font-semibold text-[#14362a]">Back to start</span> to adjust.</p>
        </div>
      )}
    </div>
  );

  /* ---------- big live preview panel ---------- */
  const designPatch = manualId ? designPatchFromTemplate(manualId) : proposal?.patch;
  // Review starts with the saved/current draft; later steps change design only.
  // Never substitute a gallery's sample practice or sample copy for the member's content.
  const previewSettings = step === 0 || !designPatch ? settings : { ...settings, ...toPatch(designPatch) };
  const preview = <div className="mx-auto max-w-[1100px]">
    <WebsiteDraftPreview settings={previewSettings} mobile={effectiveDevice === 'mobile'} />
  </div>;

  /* ---------- header ---------- */
  const dotLabels = ['Content', 'Style', 'Design'];
  const header = (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-3 sm:px-5">
      <button type="button" onClick={close} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
        <X className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[#14362a]">
          <RefreshCw className="h-4 w-4" style={{ color: '#23864f' }} /> Guided Rebuild
        </p>
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        {dotLabels.map((label, i) => {
          const active = i === step; const done = i < step;
          return (
            <span key={label} className="flex items-center gap-1.5">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${done || active ? 'text-white' : 'text-muted-foreground'}`}
                style={{ backgroundColor: done || active ? '#23864f' : 'rgba(0,0,0,0.06)' }}>
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`hidden text-xs font-semibold sm:inline ${active ? 'text-[#14362a]' : 'text-muted-foreground'}`}>{label}</span>
              {i < dotLabels.length - 1 && <span className="h-px w-4 bg-muted" />}
            </span>
          );
        })}
      </div>
    </header>
  );

  /* ---------- footer (desktop rail / mobile bottom) ---------- */
  const footer = (
    <div className="flex items-center justify-between gap-2 border-t bg-white p-3">
      {step === 0 ? (
        <Button variant="ghost" onClick={close}>Cancel</Button>
      ) : step === 1 ? (
        <Button variant="ghost" onClick={() => setStep(0)} className="gap-1.5"><ArrowLeft className="h-4 w-4" /> Back</Button>
      ) : (
        <Button variant="ghost" onClick={() => setStep(0)} className="gap-1.5"><ArrowLeft className="h-4 w-4" /> Back to start</Button>
      )}
      {step < 2 ? (
        <Button onClick={() => setStep(step + 1)} className="gap-1.5" style={{ backgroundColor: '#23864f' }}>Next <ArrowRight className="h-4 w-4" /></Button>
      ) : (
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={close} className="text-muted-foreground">Skip</Button>
          <Button onClick={() => setConfirming(true)} className="gap-1.5" style={{ backgroundColor: '#23864f' }}><Check className="h-4 w-4" /> Build this design</Button>
        </div>
      )}
    </div>
  );

  /* ---------- desktop device toggle (above preview) ---------- */
  const deviceToggle = !isMobile && (
    <div className="mb-4 flex items-center justify-center gap-1 rounded-lg border bg-white p-1 shadow-sm" style={{ width: 'fit-content', marginInline: 'auto' }}>
      <button type="button" onClick={() => setDevice('desktop')}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${device === 'desktop' ? 'bg-[#23864f] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
        <Monitor className="h-4 w-4" /> Desktop
      </button>
      <button type="button" onClick={() => setDevice('mobile')}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${device === 'mobile' ? 'bg-[#23864f] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
        <Smartphone className="h-4 w-4" /> Mobile
      </button>
    </div>
  );

  const overlay = (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#f6f7fb]" role="dialog" aria-modal="true" aria-label="Guided Rebuild">
      {header}

      {isMobile ? (
        /* Mobile: only the mobile preview on top, controls below. */
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 overflow-hidden border-b bg-slate-100 p-3" style={{ height: '42vh' }}>
            <div className="h-full overflow-y-auto">{preview}</div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{controls}</div>
          {footer}
        </div>
      ) : (
        /* Desktop: slim control rail + large live preview filling the page. */
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[400px] shrink-0 flex-col border-r bg-white">
            <div className="min-h-0 flex-1 overflow-y-auto p-5">{controls}</div>
            {footer}
          </aside>
          <main className="min-h-0 flex-1 overflow-y-auto bg-slate-100 p-6">
            {deviceToggle}{preview}
          </main>
        </div>
      )}

      {/* Confirm-to-build dialog — the final gate before the new look is applied. */}
      {confirming && (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Confirm build">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: '#23864f0d' }}><Check className="h-5 w-5" style={{ color: '#23864f' }} /></span>
              <h3 className="text-base font-semibold text-[#14362a]">Build this design?</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Your refreshed look ({chosenName}) will be applied to your website. Your words, services, contact &amp; reviews stay — only the look changes. You can preview it before publishing.</p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button onClick={confirmBuild} className="gap-1.5" style={{ backgroundColor: '#23864f' }}><Check className="h-4 w-4" /> Build it</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(overlay as any, document.body) as unknown as JSX.Element;
}
