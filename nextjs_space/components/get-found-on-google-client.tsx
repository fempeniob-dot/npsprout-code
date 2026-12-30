'use client';

import { useState } from 'react';
import { useAgentChat } from '@/hooks/use-agent-chat';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { GoogleSetupTracker } from '@/components/google-setup-tracker';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import { MasteryBar } from '@/components/mastery-bar';
import { EDUCATION, COMMON_CONFUSIONS } from '@/lib/google-readiness';
import {
  MapPin, ShieldCheck, Video, Sparkles, ListChecks, Lightbulb, Globe, Star,
  CheckCircle2, ArrowRight, Home, Building2, MonitorSmartphone, ChevronDown, BookOpen,
} from 'lucide-react';
import Link from 'next/link';

const NAVY = '#23864f';

const BLOCK_ICONS: Record<string, any> = {
  variations: MapPin,
  'setup-steps': ListChecks,
  'hide-address': ShieldCheck,
  verification: Video,
  optimize: Sparkles,
  guardrails: ShieldCheck,
  crosssell: Globe,
};

const ORDER = ['variations', 'setup-steps', 'hide-address', 'verification', 'optimize', 'guardrails', 'crosssell'];

function Block({ id }: { id: string }) {
  const block = EDUCATION[id];
  if (!block) return null;
  const Icon = BLOCK_ICONS[id] || Lightbulb;
  return (
    <div className="rounded-xl border border-gray-200 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(7,68,105,0.08)' }}>
          <Icon className="h-4.5 w-4.5" style={{ color: NAVY }} />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-gray-900">{block.title}</h3>
          {block.intro && <p className="text-sm text-gray-600 mt-1 leading-relaxed">{block.intro}</p>}
        </div>
      </div>
      {block.steps && (
        <div className="mt-4 space-y-3 sm:pl-12">
          {block.steps.map((s, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
              <div>
                <p className="text-sm font-medium text-gray-800">{s.title}</p>
                <p className="text-sm text-gray-600 leading-relaxed">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {block.bullets && (
        <ul className="mt-4 space-y-2 sm:pl-12">
          {block.bullets.map((b, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
              <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0 text-emerald-600" />
              <span className="leading-relaxed">{b}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GetFoundOnGoogleClient() {
  const chat = useAgentChat();
  const [refOpen, setRefOpen] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-10">
      <CoachTour tourId="google-profile-confirm" />
      {/* Short intro */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4" style={{ color: NAVY }} />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Get Found on Google</span>
          </div>
          <GuideMeButton tourId="google-profile-confirm" />
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
          Show up on Google &amp; Maps — even from a home office
        </h1>
        <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">
          You can be on Google without a storefront, and keep your home address private. We’ll walk you through it one step at a time.
        </p>
        <MasteryBar feature="google-visibility" className="mt-3 max-w-md" />
      </div>

      {/* THE MAIN EVENT: guided, checkable, one-step-at-a-time tracker */}
      <GoogleSetupTracker />

      {/* Reference & myth-busters — collapsed by default to keep the screen calm */}
      <Collapsible open={refOpen} onOpenChange={setRefOpen}>
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3.5 text-left hover:bg-gray-50 transition-colors">
            <span className="flex items-center gap-2.5">
              <BookOpen className="h-4.5 w-4.5" style={{ color: NAVY }} />
              <span>
                <span className="block text-sm font-semibold text-gray-900">Reference &amp; common confusions</span>
                <span className="block text-[11px] text-gray-500">The full guide and myth-busters — open only if you want the detail</span>
              </span>
            </span>
            <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${refOpen ? 'rotate-180' : ''}`} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-4 pt-4">
          {/* Which one are you? */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: Home, label: 'Home office', tag: 'Service-Area Business', desc: 'Hide your address, serve a local area.' },
              { icon: MonitorSmartphone, label: 'Telehealth only', tag: 'Service-Area Business', desc: 'Same setup — list the areas you serve.' },
              { icon: Building2, label: 'Clinic/office', tag: 'Storefront profile', desc: 'Show your address so nearby patients find you.' },
            ].map((c) => (
              <Card key={c.label} className="border-gray-200">
                <CardContent className="p-4">
                  <c.icon className="h-5 w-5" style={{ color: NAVY }} />
                  <p className="text-sm font-semibold text-gray-900 mt-2">{c.label}</p>
                  <Badge variant="secondary" className="mt-1 text-[10px]">{c.tag}</Badge>
                  <p className="text-xs text-gray-600 mt-2 leading-relaxed">{c.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Common confusions */}
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-semibold text-amber-900">Common confusions, cleared up</h2>
              </div>
              <Accordion type="single" collapsible className="w-full">
                {COMMON_CONFUSIONS.map((m, i) => (
                  <AccordionItem key={i} value={`myth-${i}`} className="border-amber-200">
                    <AccordionTrigger className="text-left text-sm font-medium text-amber-900 hover:no-underline py-3">
                      {m.myth}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-amber-800/90 leading-relaxed">
                      {m.truth}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>

          {/* Full guide */}
          <div>
            <h2 className="text-base font-semibold text-gray-900 mb-3">The full guide</h2>
            <div className="space-y-3">
              {ORDER.map((id) => <Block key={id} id={id} />)}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Cross-sell */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="border-gray-200">
          <CardContent className="p-5">
            <Globe className="h-5 w-5" style={{ color: NAVY }} />
            <h3 className="text-sm font-semibold text-gray-900 mt-2">Build a website that helps you rank</h3>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed">
              A location-focused website boosts your Google ranking. Webster can make one with you in My Website.
            </p>
            <Link href="/my-website">
              <Button variant="outline" size="sm" className="mt-3">
                Open My Website <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </Link>
          </CardContent>
        </Card>
        <Card className="border-gray-200">
          <CardContent className="p-5">
            <Star className="h-5 w-5" style={{ color: NAVY }} />
            <h3 className="text-sm font-semibold text-gray-900 mt-2">{REVIEW_TASKS.review_request.title}</h3>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed">
              {REVIEW_TASKS.review_request.text}
            </p>
            {chat && (
              <Link href={REVIEW_CHAT_HREF}>
                <Button variant="outline" size="sm" className="mt-3">
                  {REVIEW_BUTTON} <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
