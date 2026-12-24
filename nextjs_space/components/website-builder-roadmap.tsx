'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Wand2, AlertTriangle, CheckCircle2, Sparkles, Globe, Layers, Rocket,
  MessageSquare, Palette, Target, Shield, Smartphone, Zap, Star,
  Users, Search, Image as ImageIcon, ArrowRight, Clock, TrendingUp,
} from 'lucide-react';

const NAVY = '#23864f';

type Status = 'done' | 'in_progress' | 'planned';

const STATUS_STYLE: Record<Status, { label: string; bg: string; text: string }> = {
  done: { label: 'Shipped', bg: '#dcfce7', text: '#15803d' },
  in_progress: { label: 'In progress', bg: '#dbeafe', text: '#1d4ed8' },
  planned: { label: 'Planned', bg: '#f1f5f9', text: '#475569' },
};

function StatusBadge({ status }: { status: Status }) {
  const s = STATUS_STYLE[status];
  return (
    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: s.bg, color: s.text }}>
      {s.label}
    </span>
  );
}

const COMPETITORS = [
  { name: 'Wix AI', bestAt: 'All-around business platform; huge app ecosystem', onboarding: 'Conversational chatbot — asks business type, goals, tone, then builds live', learn: 'Adaptive Q&A; regenerate-by-chat; deep SEO tools' },
  { name: 'Squarespace Blueprint', bestAt: 'Design quality & brand polish', onboarding: 'Structured 5-step flow: topic → goals → pages → colors → fonts, live preview', learn: 'Curated choices prevent ugly output — “guardrails beat freedom”' },
  { name: 'Durable', bestAt: 'Speed for local service businesses', onboarding: '3 questions (name, location, industry) → site in ~30s + CRM', learn: 'Extreme speed + bundled business tools — our closest analog' },
  { name: 'Hostinger AI', bestAt: 'Budget, all-in-one hosting', onboarding: '~60s generation from a prompt + brand info', learn: 'Value + speed; hosting/SSL handled' },
  { name: 'Framer AI', bestAt: 'Design-forward, animated marketing sites', onboarding: 'Prompt + visual, Figma-like editor', learn: 'Pixel control & motion polish after generation' },
  { name: 'Lovable / v0 / Bolt', bestAt: 'Full code ownership, exportable', onboarding: 'Natural-language “vibe coding”', learn: 'Not our lane, but shows demand for editability' },
];

const PATTERNS = [
  { icon: Layers, title: 'Hybrid workflow', desc: 'AI gets you 80%, an easy editor finishes the last 20%. Winners never ship the raw draft as final.' },
  { icon: Target, title: 'Context-aware generation', desc: 'Analyze business type + audience + brand and build a structure that fits — not template-filling.' },
  { icon: Sparkles, title: 'Section-by-section', desc: 'One giant prompt loses context and creates bugs. Section-scoped generation is more reliable.' },
  { icon: Shield, title: 'Guardrails & curated choices', desc: 'For non-designers, curated options beat unlimited freedom — they prevent ugly, broken layouts.' },
  { icon: Star, title: 'Real design & social proof', desc: 'Images, hierarchy, whitespace, testimonials. Social proof alone can lift conversion 270%+.' },
  { icon: MessageSquare, title: 'Refine by conversation', desc: '“Make it warmer,” “shorten the about,” “add a section for teens.” Regenerate just that part.' },
];

const HEALTHCARE = [
  { icon: Smartphone, title: 'Mobile-first', desc: '60%+ of patient traffic is mobile; desktop-first clutter kills conversion.' },
  { icon: Zap, title: 'Fast', desc: 'A 1-second delay can cut conversions ~20%. Keep load under 3s.' },
  { icon: Target, title: 'Frictionless booking', desc: 'A clear “Schedule a Consultation” CTA above the fold and repeated down the page.' },
  { icon: Shield, title: 'Trust-building', desc: 'Provider bio + photo, credentials (PMHNP, board-certified), insurance, “what to expect.”' },
  { icon: MessageSquare, title: 'Trust language, not fear', desc: '“Proven,” “compassionate,” “you deserve” convert better than clinical/fear framing.' },
  { icon: CheckCircle2, title: 'HIPAA-safe', desc: 'No outcome guarantees, no PHI, privacy note on forms. Already baked in — we keep it.' },
];

const GAPS = [
  { cap: 'Intake depth', best: '5–15 adaptive questions', gap: 'Fixed', tone: 'done' as Status },
  { cap: 'Content formatting', best: 'Clean, structured, styled', gap: 'Fixed', tone: 'done' as Status },
  { cap: 'Visual design', best: 'Images, hierarchy, social proof', gap: 'Fixed', tone: 'done' as Status },
  { cap: 'Trust elements', best: 'Testimonials, photo, credentials', gap: 'Fixed', tone: 'done' as Status },
  { cap: 'Booking CTA', best: 'Prominent, repeated, above fold', gap: 'Fixed', tone: 'done' as Status },
  { cap: 'Editing after generation', best: 'Full visual editor', gap: 'Inline edit + preview toggle', tone: 'done' as Status },
  { cap: 'Refine by conversation', best: '"Make it warmer"', gap: 'Shipped', tone: 'done' as Status },
  { cap: 'Healthcare specialization', best: 'Generic tools can’t match', gap: 'Our advantage', tone: 'done' as Status },
];

const PHASES: { phase: string; title: string; status: Status; items: string[] }[] = [
  {
    phase: 'Phase 0', title: 'Fixes — kill the embarrassing output', status: 'done',
    items: [
      'Structured content (services & steps as data, not raw text) — no more ** or <p> leaks.',
      'A defensive cleaner strips any stray markdown/HTML before it can reach a page.',
      'A validation gate blocks generation on empty or placeholder profile data — “garbage in” is now impossible.',
    ],
  },
  {
    phase: 'Phase 1', title: 'Smarter intake — the guided wizard', status: 'done',
    items: [
      '5-step wizard (Squarespace Blueprint model): practice basics → who you help → what’s different → goal + booking → look & feel.',
      'Pre-filled from your profile so it takes ~60 seconds.',
      'Every answer maps directly into the generation prompt for genuinely tailored copy.',
    ],
  },
  {
    phase: 'Phase 2', title: 'Richer design & trust', status: 'done',
    items: [
      'Hero with calming imagery + prominent booking CTA, repeated after services and in the footer.',
      'Auto trust badges (board-certified PMHNP, years, insurance, telehealth) and a provider/about photo.',
      '“What to expect” journey section + a HIPAA-safe testimonials slot.',
    ],
  },
  {
    phase: 'Phase 3', title: 'Refine by conversation', status: 'done',
    items: [
      'After preview, type plain requests like "make it warmer," "sound more professional," or "emphasize telehealth" and the whole site updates.',
      'One-tap suggestion chips for the most common tweaks — no prompt-writing needed.',
    ],
  },
  {
    phase: 'Phase 4', title: 'Polish & edit', status: 'done',
    items: [
      'Inline editing of the headline, subtitle, button, about, services, and steps before publishing (AI-draft + human-polish).',
      'Live mobile/desktop preview toggle so you see exactly how patients will.',
    ],
  },
  {
    phase: 'Phase 5', title: 'Differentiators only we can do', status: 'in_progress',
    items: [
      'Shipped: auto-generate a dedicated "For Referring Providers" page (toggle it on in the wizard).',
      'Next: demand-aware copy using local ZIP signals (e.g. emphasize telehealth in provider-shortage areas).',
      'Next: one-click push of the description/services into Google Business Profile autopilot.',
    ],
  },
  {
    phase: 'Phase 6', title: 'Template gallery reimagined — show the finished result', status: 'done',
    items: [
      'The gap: our old "templates" were abstract colored wireframes that differed only by hue. Best-in-class builders (Wix, Squarespace, Mobirise) sell the outcome — realistic, full previews you can browse and fall in love with before you commit.',
      'Tier 1 — Real previews: each template now renders through the exact same engine patients see, so the thumbnail IS the finished site. A full-screen preview with a desktop/mobile toggle and a "Start from this template" CTA turns browsing into the highest-intent moment.',
      'Tier 2 — Genuine variety: templates differ in structure, not just color — distinct hero layouts (centered / split-with-photo / left), about + services arrangements, font pairings, section order and personality. Filter the gallery by who you serve (adults, anxiety & depression, telehealth, child & youth, recovery).',
      'Tier 3 — Desire-first funnel + live personalization: lead with the gallery instead of stat chips, and the preview fills in your real name, city, and specialties — so within seconds you see your own beautiful site, not a generic mockup.',
    ],
  },
  {
    phase: 'Phase 7', title: 'Designer-grade template variations — each one its own "fire"', status: 'in_progress',
    items: [
      'The insight from research: the highest-converting mental-health sites don\'t just reorder sections — they carry a distinct DESIGN PERSONALITY. A calm-clinical practice should read like a medical journal; a family practice should feel bright and friendly; a recovery practice should feel serene and spa-like. Same content engine, six unmistakably different "designed" looks.',
      'Design Kits: every template now applies its own hero backdrop (editorial rules, organic gradient blobs, telehealth gradient mesh, playful floating shapes, airy spa wash, or an executive fine-grid band), plus an "eyebrow" kicker above headings, bespoke button + card radii, and card treatments (accent-bar, soft, lift, outline) — the finishing touches that separate a professionally-commissioned site from a template.',
      'Conversion blueprint baked in: the proven 6-section structure — an above-the-fold hero that answers "is this for me, can I trust you, what\'s next" in three seconds, a credentials trust row, a human-first about, a step-by-step "what to expect," specialty service cards, testimonials, insurance transparency, and a repeated booking CTA.',
      'Public showcase: the template gallery and finished designs are now surfaced on a public marketing page (/practice-websites) linked from the home page, so prospective providers can browse the designs and see the quality before they ever sign up.',
      'Next: per-section color accents and an optional "designer polish" pass that a provider can toggle, plus expanding to specialty-specific hero imagery.',
    ],
  },
  {
    phase: 'Phase 8', title: 'WordPress integration', status: 'planned',
    items: [
      'Why: many NPs (or their VAs) already run — or expect — a WordPress site; meet them where they are instead of forcing a platform switch.',
      'Publish/export the generated practice site to WordPress: map our sections to Gutenberg blocks (or a lightweight NPSprout plugin/theme) so the layout, copy and images carry over cleanly.',
      'Connect an existing WordPress site via the WordPress REST API (application password / OAuth) to push content updates and keep the site in sync.',
      'Keep SEO intact on export — meta titles/descriptions, schema markup, and the booking CTA transfer with the content.',
      'Part of this cycle’s Website Builder refinement; scope the publish path first, then two-way sync.',
    ],
  },
];

const SUCCESS = [
  'No raw markdown or HTML ever appears on a published page.',
  'A site from a complete profile looks professional enough to publish with zero edits.',
  'Mobile-first, loads fast, booking CTA above the fold.',
  'Includes provider photo, credentials, insurances, and a testimonials slot.',
  'Uniquely PMHNP-aware (language, trust signals, HIPAA-safe) in a way Wix/Durable can’t match.',
];

export function WebsiteBuilderRoadmap() {
  const shipped = PHASES.filter((p) => p.status === 'done').length;
  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="rounded-2xl overflow-hidden shadow-sm" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #1c6d41 100%)` }}>
        <div className="p-6 sm:p-8 text-white">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Wand2 className="w-5 h-5" />
            </div>
            <Badge className="bg-white/15 text-white border-0 hover:bg-white/25">Research + Roadmap</Badge>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight max-w-3xl">
            Making the One-Click Website Builder the best AI site builder for PMHNP practices
          </h2>
          <p className="text-white/85 mt-3 max-w-2xl text-sm sm:text-base">
            Not a generic Wix or Durable clone — the tool that understands psychiatric private practice better than
            anyone. Here is the research behind it, what went wrong in the early output, and the plan that fixes it.
          </p>
          <div className="flex flex-wrap gap-4 mt-6">
            <div className="bg-white/10 rounded-xl px-4 py-3">
              <div className="text-2xl font-bold">{shipped}/3</div>
              <div className="text-xs text-white/80">near-term phases shipped</div>
            </div>
            <div className="bg-white/10 rounded-xl px-4 py-3">
              <div className="text-2xl font-bold">6</div>
              <div className="text-xs text-white/80">builders researched</div>
            </div>
            <div className="bg-white/10 rounded-xl px-4 py-3">
              <div className="text-2xl font-bold">HIPAA</div>
              <div className="text-xs text-white/80">safe by design</div>
            </div>
          </div>
        </div>
      </div>

      {/* The two problems */}
      <div>
        <h3 className="font-display text-xl font-bold mb-1" style={{ color: NAVY }}>What went wrong — and what we fixed</h3>
        <p className="text-sm text-muted-foreground mb-4">The early screenshot had two separate problems. Both are now addressed.</p>
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="border-l-4" style={{ borderLeftColor: '#f59e0b' }}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span className="font-semibold">Problem A — Garbage in, garbage out</span>
                </div>
                <StatusBadge status="done" />
              </div>
              <p className="text-sm text-muted-foreground">
                The profile was nearly empty, so junk values (“Snip,” “About Gfgb huj,” placeholder email/ZIP) flowed
                straight onto the page.
              </p>
              <div className="mt-3 flex items-start gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span><strong>Fixed:</strong> a validation gate + guided wizard now require real practice details before anything generates.</span>
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4" style={{ borderLeftColor: '#ef4444' }}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span className="font-semibold">Problem B — Real rendering bugs</span>
                </div>
                <StatusBadge status="done" />
              </div>
              <p className="text-sm text-muted-foreground">
                Services printed raw <code className="text-xs bg-muted px-1 rounded">**markdown**</code> and About showed
                literal <code className="text-xs bg-muted px-1 rounded">&lt;p&gt;</code> tags — the page rendered mixed markup as flat text.
              </p>
              <div className="mt-3 flex items-start gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span><strong>Fixed:</strong> structured output + a cleaner that strips stray markup, rendered as real styled sections.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Competitor research */}
      <div>
        <h3 className="font-display text-xl font-bold mb-1" style={{ color: NAVY }}>The AI website builder landscape (2026)</h3>
        <p className="text-sm text-muted-foreground mb-4">The market split into two camps. We compete in the fast, guided, business-focused one.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {COMPETITORS.map((c) => (
            <Card key={c.name} className="h-full">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Globe className="w-4 h-4" style={{ color: NAVY }} />
                  <span className="font-semibold">{c.name}</span>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{c.bestAt}</p>
                <div className="text-xs">
                  <div className="text-muted-foreground mb-1"><span className="font-medium text-foreground">Onboarding:</span> {c.onboarding}</div>
                  <div className="flex items-start gap-1.5 mt-2 rounded-lg p-2" style={{ backgroundColor: `${NAVY}0A` }}>
                    <Sparkles className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
                    <span>{c.learn}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Patterns */}
      <div>
        <h3 className="font-display text-xl font-bold mb-1" style={{ color: NAVY }}>What sets the best apart</h3>
        <p className="text-sm text-muted-foreground mb-4">The patterns that repeat across every top tool.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PATTERNS.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="flex items-start gap-3 rounded-xl border p-4 bg-white">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${NAVY}12` }}>
                  <Icon className="w-4 h-4" style={{ color: NAVY }} />
                </div>
                <div>
                  <div className="font-medium text-sm">{p.title}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Healthcare best practices */}
      <div className="rounded-2xl p-6" style={{ backgroundColor: `${NAVY}06` }}>
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-5 h-5" style={{ color: NAVY }} />
          <h3 className="font-display text-xl font-bold" style={{ color: NAVY }}>Our moat: healthcare-specific best practices</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">Generic builders don’t know healthcare. A private-practice site is a “digital front desk,” not a brochure.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {HEALTHCARE.map((h) => {
            const Icon = h.icon;
            return (
              <div key={h.title} className="flex items-start gap-3 rounded-xl bg-white border p-4">
                <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
                <div>
                  <div className="font-medium text-sm">{h.title}</div>
                  <p className="text-xs text-muted-foreground mt-0.5">{h.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gap analysis */}
      <div>
        <h3 className="font-display text-xl font-bold mb-1" style={{ color: NAVY }}>Where we stand vs. best-in-class</h3>
        <p className="text-sm text-muted-foreground mb-4">We already win on specialization. The near-term gaps are now closed.</p>
        <div className="rounded-xl border overflow-hidden">
          <div className="grid grid-cols-12 text-xs font-semibold px-4 py-2.5 text-white" style={{ backgroundColor: NAVY }}>
            <div className="col-span-4">Capability</div>
            <div className="col-span-5">Best-in-class</div>
            <div className="col-span-3 text-right">Status</div>
          </div>
          {GAPS.map((g, i) => (
            <div key={g.cap} className={`grid grid-cols-12 px-4 py-3 text-sm items-center ${i % 2 ? 'bg-muted/40' : 'bg-white'}`}>
              <div className="col-span-4 font-medium">{g.cap}</div>
              <div className="col-span-5 text-muted-foreground text-xs sm:text-sm">{g.best}</div>
              <div className="col-span-3 flex justify-end"><StatusBadge status={g.tone} /></div>
            </div>
          ))}
        </div>
      </div>

      {/* Roadmap phases */}
      <div>
        <h3 className="font-display text-xl font-bold mb-1" style={{ color: NAVY }}>The roadmap</h3>
        <p className="text-sm text-muted-foreground mb-5">How ours becomes the best — for this niche. Phases 0–2 are already live.</p>
        <div className="space-y-4">
          {PHASES.map((ph) => (
            <Card key={ph.phase} className="overflow-hidden">
              <div className="flex">
                <div className="w-1.5 flex-shrink-0" style={{ backgroundColor: ph.status === 'done' ? '#22c55e' : ph.status === 'in_progress' ? '#3b82f6' : '#cbd5e1' }} />
                <CardContent className="p-5 flex-1">
                  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide" style={{ color: NAVY }}>{ph.phase}</span>
                      <span className="font-semibold">{ph.title}</span>
                    </div>
                    <StatusBadge status={ph.status} />
                  </div>
                  <ul className="space-y-1.5">
                    {ph.items.map((it, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        {ph.status === 'done'
                          ? <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                          : <ArrowRight className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />}
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Success criteria */}
      <div className="rounded-2xl p-6 text-white" style={{ background: `linear-gradient(135deg, ${NAVY} 0%, #1c6d41 100%)` }}>
        <div className="flex items-center gap-2 mb-3">
          <Rocket className="w-5 h-5" />
          <h3 className="font-display text-xl font-bold">How we’ll know it’s best-in-class</h3>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {SUCCESS.map((s, i) => (
            <div key={i} className="flex items-start gap-2.5 bg-white/10 rounded-xl p-3.5">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-300" />
              <span className="text-sm text-white/90">{s}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}