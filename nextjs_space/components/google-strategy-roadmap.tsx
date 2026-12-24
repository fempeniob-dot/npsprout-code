'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  MapPin, ShieldCheck, Video, Sparkles, Lightbulb, Globe, Star,
  CheckCircle2, Users, Search, Rocket, Wrench, ClipboardCheck,
} from 'lucide-react';

const NAVY = '#23864f';

const RESEARCH = [
  {
    icon: MapPin,
    title: 'Home offices CAN be on Google — as a Service-Area Business',
    points: [
      'Answer “No” to “do customers visit you”, give a real address for verification only, then hide it.',
      'PO boxes and virtual offices get profiles suspended — use the real address, then toggle it private.',
      'Define up to 20 service areas (cities/ZIPs) that patients see instead of the address.',
    ],
  },
  {
    icon: Search,
    title: 'What actually drives ranking (“prominence”)',
    points: [
      'Primary category is the single strongest signal — pick the most specific one available.',
      'The Services menu is a hidden lever most practices leave empty.',
      'Original photos beat stock; weekly posts and consistent Name/Address/Phone help.',
    ],
  },
  {
    icon: Video,
    title: 'Verification without a storefront',
    points: [
      'Google asks for a 30–90 second continuous video showing surroundings, business proof, and access.',
      'Talking-only footage fails — you must SHOW license, materials, street signs.',
      'A guided checklist gets it approved on the first try.',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'HIPAA + FTC guardrails (why healthcare is different)',
    points: [
      'FTC’s 2024 rule bans “review gating” — asking only happy patients is now illegal.',
      'PMHNPs generally shouldn’t solicit reviews from current patients; never confirm someone is a patient.',
      'Google messaging is a privacy risk — disable it or add a “don’t share health info” auto-reply.',
    ],
  },
  {
    icon: Users,
    title: 'What the big tools sell (and where we win)',
    points: [
      'Birdeye/Podium are enterprise, contract-locked; NiceJob/BrightLocal serve SMBs on review automation + local SEO.',
      'None are built for the HIPAA/ethics reality of a mental-health practice.',
      'Our edge: a healthcare-aware, plain-English setup that removes the home-office fear.',
    ],
  },
];

const PHASES = [
  {
    phase: 'Phase 1',
    title: 'Google Readiness journey + education hub',
    status: 'live',
    icon: Rocket,
    why: 'The front door. A 4-question check that meets a nervous, non-marketer owner where they are and builds a personal, plain-English plan — plus a full “Get Found on Google” hub with the step-by-step, video-verification checklist, and compliance guardrails.',
    bullets: [
      '4-tap questionnaire on Reviews, Website, and Google-posts tools (non-blocking, dismissible)',
      'Personalized recommendation: create-SAB / hide-address / optimize',
      'Common-confusion myth-busters + full setup guide',
    ],
  },
  {
    phase: 'Phase 2',
    title: 'Guided setup wizard + video-verification coach',
    status: 'planned',
    icon: ClipboardCheck,
    why: 'Turn the education into a do-it-with-me checklist that tracks each setup step to done, with a dedicated coach for the video that trips most home offices up.',
    bullets: [
      'Step tracker that remembers what’s complete',
      'Video-verification shot list + example script',
      'Category & Services picker tuned for PMHNPs',
    ],
  },
  {
    phase: 'Phase 3',
    title: 'Deeper integrations to make it effortless',
    status: 'planned',
    icon: Wrench,
    why: 'Reduce manual work: sync Name/Address/Phone from the practice profile, connect the review link automatically, and schedule Google posts from the content calendar.',
    bullets: [
      'Auto-sync NAP from the practice profile',
      'One-tap Google review link into the review flows',
      'Google post scheduling from the Content Calendar',
    ],
  },
];

const STATUS_STYLE: Record<string, string> = {
  live: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  planned: 'bg-gray-100 text-gray-600 border-gray-200',
};

export function GoogleStrategyRoadmap() {
  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl p-6 sm:p-8 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #23864f)` }}>
        <div className="flex items-center gap-2 mb-2">
          <MapPin className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wide text-white/80">Initiative</span>
        </div>
        <h2 className="font-display text-2xl font-bold">Get Found on Google — for small, home-office practices</h2>
        <p className="text-sm text-white/90 mt-2 leading-relaxed max-w-2xl">
          A tailored strategy for our ideal client: a solo or small PMHNP practice, often run from a home office,
          whose owner assumes they can’t be on Google Maps. Correcting that is a genuinely valuable thing this platform can own.
        </p>
      </div>

      {/* What we already have */}
      <Card className="border-gray-200">
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-5 w-5" style={{ color: NAVY }} />
            <h3 className="text-base font-semibold text-gray-900">What the app already has to build on</h3>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">
            We’re further along than most: a Review Booster, a compliant patient-feedback survey (shows the Google review link
            to everyone — no gating), an AI review-response drafter, a Google Business post generator, an AI content calendar,
            a Website Builder with medical SEO, and a Google Place ID field. The missing link was the front door — getting a
            nervous owner from “I don’t have this” to a verified, optimized profile. That’s what this initiative adds.
          </p>
        </CardContent>
      </Card>

      {/* Research findings */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-5 w-5" style={{ color: NAVY }} />
          <h3 className="text-base font-semibold text-gray-900">Deep-research findings</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {RESEARCH.map((r) => (
            <Card key={r.title} className="border-gray-200">
              <CardContent className="p-4">
                <div className="flex items-start gap-2">
                  <r.icon className="h-4.5 w-4.5 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
                  <h4 className="text-sm font-semibold text-gray-900">{r.title}</h4>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {r.points.map((p, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-emerald-600" />
                      <span className="leading-relaxed">{p}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Phased plan */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Rocket className="h-5 w-5" style={{ color: NAVY }} />
          <h3 className="text-base font-semibold text-gray-900">The build plan</h3>
        </div>
        <div className="space-y-3">
          {PHASES.map((p) => (
            <Card key={p.phase} className="border-gray-200">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(7,68,105,0.08)' }}>
                      <p.icon className="h-4.5 w-4.5" style={{ color: NAVY }} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{p.phase}</span>
                        <Badge variant="outline" className={`text-[10px] ${STATUS_STYLE[p.status]}`}>
                          {p.status === 'live' ? 'Live' : 'Planned'}
                        </Badge>
                      </div>
                      <h4 className="text-sm font-semibold text-gray-900 mt-0.5">{p.title}</h4>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-600 mt-3 leading-relaxed">{p.why}</p>
                <ul className="mt-2.5 space-y-1.5">
                  {p.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: p.status === 'live' ? '#059669' : '#9ca3af' }} />
                      <span className="leading-relaxed">{b}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Cross-sell */}
      <Card className="border-gray-200 bg-gray-50">
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-2">How it connects to the rest of the platform</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-start gap-2">
              <Globe className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
              <p className="text-xs text-gray-600 leading-relaxed">
                A location-focused <span className="font-medium">website</span> raises Google ranking — so “get found” pulls users into the Website Builder.
              </p>
            </div>
            <div className="flex items-start gap-2">
              <Star className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
              <p className="text-xs text-gray-600 leading-relaxed">
                A verified profile needs a steady, compliant flow of <span className="font-medium">reviews</span> and posts — pulling users into the Review system.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
