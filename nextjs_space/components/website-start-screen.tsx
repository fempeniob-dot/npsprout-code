'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import {
  Rocket, ArrowRight, ArrowUpRight, ShieldCheck, Smartphone, Star, TrendingUp,
  Sparkles, PencilRuler, Eye, Check,
} from 'lucide-react';
import {
  GALLERY_TEMPLATES, GALLERY_FILTERS, filterGalleryTemplates,
  type GalleryTemplate,
} from '@/lib/website-template-gallery';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import { TemplatePreviewModal } from '@/components/template-preview-modal';
import type { PreviewPersonalization } from '@/lib/template-preview-settings';
import { useActor } from '@/components/actor-preview';
import { personaProfile, overlayFromProfile } from '@/lib/preview/persona-profile';
import { cn } from '@/lib/utils';

interface StartScreenProps {
  /** Fired when the user chooses to launch the guided builder, optionally with a chosen template. */
  onBuild: (templateId?: string) => void;
  /** Fired when the user prefers to skip straight to the advanced editor. */
  onStartBlank: () => void;
  /** Content shown directly under the banner (Brand Kit card). */
  afterHero?: ReactNode;
}

const STAT_CHIPS = [
  { icon: TrendingUp, label: 'Top practice sites convert 8–20%', sub: 'vs. a ~3.6% median' },
  { icon: Star, label: 'Reviews lift conversions 270%', sub: 'social proof, built in' },
  { icon: Smartphone, label: '60%+ of patients browse on mobile', sub: 'every layout is mobile-perfect' },
  { icon: ShieldCheck, label: 'HIPAA-safe by construction', sub: 'forms never collect PHI' },
];

export function WebsiteStartScreen({ onBuild, onStartBlank, afterHero, canUsePremium = false }: StartScreenProps & { canUsePremium?: boolean }) {
  const [filter, setFilter] = useState('all');
  const [modalTemplate, setModalTemplate] = useState<GalleryTemplate | null>(null);
  const [personalize, setPersonalize] = useState<PreviewPersonalization | undefined>(undefined);
  const { actor } = useActor();

  // Pull the provider's real profile so previews feel like "my site" (Tier 3).
  // While an admin previews a non-self persona, read that persona's sandboxed
  // fixture instead, so the real account's profile never bleeds into the preview.
  useEffect(() => {
    let active = true;
    const persona = personaProfile(actor);
    if (persona) {
      setPersonalize(overlayFromProfile(persona));
      return () => { active = false; };
    }
    (async () => {
      try {
        const res = await fetch('/api/profile');
        if (!res.ok || !active) return;
        const u = await res.json();
        const p = u?.practiceProfile ?? {};
        const cities: string[] = Array.isArray(p.serviceCities) ? p.serviceCities : [];
        const certs: string[] = Array.isArray(p.certifications) ? p.certifications : [];
        setPersonalize({
          providerName: u?.name || null,
          practiceName: p.practiceName || null,
          specialties: Array.isArray(p.specialties) ? p.specialties : null,
          insurances: Array.isArray(p.insurances) ? p.insurances : null,
          states: Array.isArray(p.states) ? p.states : null,
          city: cities[0] || null,
          zipCode: p.zipCode || null,
          credentials: certs.join(', ') || p.education || null,
          yearsExperience: typeof p.yearsExperience === 'number' ? p.yearsExperience : null,
          bookingUrl: p.bookingLink || null,
          phone: p.phone || null,
          email: u?.email || null,
        });
      } catch {
        // non-fatal — previews just show demo identity
      }
    })();
    return () => { active = false; };
  }, [actor]);

  const templates = useMemo(() => filterGalleryTemplates(filter), [filter]);

  return (
    <div className="space-y-8">
      {/* Compact hero — the desire-first funnel leads with outcome, then the gallery */}
      <motion.div
        data-coach="wb-hero"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl border border-[#23864f]/10 bg-gradient-to-br from-[#23864f] to-[#1c6d41] px-6 py-8 text-white sm:px-10 sm:py-10"
      >
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-lg bg-white/5" />
        <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-lg bg-white/5" />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" /> Built for psychiatric practices
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            Your website, built with you — in about five minutes.
          </h1>
          <p className="mt-2 text-sm text-white/80 sm:text-base">
            Answer a few quick questions and Sprout Guide builds it for you. Not sure about something? Tap &ldquo;Decide for me&rdquo;.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button
              onClick={() => onBuild()}
              className="h-12 gap-2 rounded-xl bg-white px-8 text-base font-semibold text-[#23864f] shadow-lg transition hover:bg-white hover:shadow-xl"
            >
              Build my website <ArrowRight className="h-5 w-5" />
            </Button>
            <button
              onClick={onStartBlank}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-white/80 underline-offset-4 hover:text-white hover:underline"
            >
              <PencilRuler className="h-3.5 w-3.5" /> Start blank instead
            </button>
          </div>
        </div>
      </motion.div>

      {afterHero}

      {/* Gallery — the centerpiece */}
      <div>
        <div data-coach="wb-templates" className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#181e25]">Choose a starting point</h2>
            <p className="text-sm text-muted-foreground">Each is a complete, conversion-tuned website — not a blank canvas.</p>
          </div>
        </div>

        {/* Filter chips */}
        <div className="mb-4 flex flex-wrap gap-2">
          {GALLERY_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-xs font-medium transition',
                filter === f.id
                  ? 'border-[#23864f] bg-[#23864f] text-white shadow-sm'
                  : 'border-black/10 bg-white text-slate-600 hover:border-[#23864f]/40 hover:text-[#23864f]'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="group flex flex-col overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm transition hover:shadow-lg"
            >
              {/* Real preview thumbnail */}
              {/* A div (not <button>): the thumbnail renders a full site, including form
                  buttons, and nested buttons are invalid HTML (hydration error). */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setModalTemplate(t)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setModalTemplate(t);
                  }
                }}
                className="relative block h-56 w-full cursor-pointer overflow-hidden bg-slate-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#23864f]"
                aria-label={`Preview ${t.name}`}
              >
                <div aria-hidden="true" className="pointer-events-none h-full">
                  <TemplatePreviewFrame template={t} mode="thumb" personalize={personalize} className="h-full" />
                </div>
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/0 opacity-0 transition group-hover:bg-slate-900/30 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#23864f] shadow">
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </span>
                </div>
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => t.premium && !canUsePremium ? setModalTemplate(t) : onBuild(t.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (t.premium && !canUsePremium) setModalTemplate(t); else onBuild(t.id);
                  }
                }}
                aria-label={t.premium && !canUsePremium ? `Explore premium: ${t.name}` : `Use the ${t.name} design`}
                className="flex flex-1 cursor-pointer flex-col p-4 transition-colors hover:bg-[#23864f]/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#23864f]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#181e25]">{t.name}</h3>
                  <span className="rounded-lg bg-[#23864f]/8 px-2 py-0.5 text-[10px] font-medium text-[#23864f]">{t.premium ? 'Premium' : 'Essential'}</span>
                </div>
                <p className="mt-1 text-xs font-medium" style={{ color: t.primaryColor }}>{t.tagline}</p>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <p className="text-xs text-muted-foreground">{t.whoFor}</p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-[#23864f] transition-all duration-200 group-hover:bg-[#23864f] group-hover:text-white group-hover:shadow-md">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Credibility strip — now secondary, reinforcing after desire */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_CHIPS.map((chip, i) => (
          <motion.div
            key={chip.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 * i }}
            className="rounded-xl border border-black/5 bg-white p-4 shadow-sm"
          >
            <chip.icon className="h-5 w-5 text-[#23864f]" />
            <p className="mt-2 text-sm font-semibold leading-snug text-[#181e25]">{chip.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{chip.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Reassurance CTA */}
      <div data-coach="wb-build" className="flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed border-[#23864f]/30 bg-[#23864f]/5 p-5 text-center sm:flex-row sm:text-left">
        <div className="flex items-center gap-2">
          <Check className="h-5 w-5 text-[#23864f]" />
          <p className="text-sm text-[#181e25]">
            <span className="font-semibold">Nothing is permanent.</span> Pick any template — you can change colors,
            copy, and layout anytime after.
          </p>
        </div>
        <Button onClick={() => onBuild()} className="shrink-0 gap-1.5 bg-[#23864f] text-white hover:bg-[#1c6d41]">
          <Rocket className="h-4 w-4" /> Build my website
        </Button>
      </div>

      <TemplatePreviewModal
        canUsePremium={canUsePremium}
        template={modalTemplate}
        open={!!modalTemplate}
        onOpenChange={(o) => { if (!o) setModalTemplate(null); }}
        onSelect={(t) => { setModalTemplate(null); onBuild(t.id); }}
        personalize={personalize}
      />
    </div>
  );
}
