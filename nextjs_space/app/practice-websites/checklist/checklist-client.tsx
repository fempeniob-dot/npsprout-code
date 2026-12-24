'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  ArrowRight, Printer, CheckCircle2, GraduationCap,
  UserCircle, Award, Stethoscope, CreditCard, Route, Star, MousePointerClick, Smartphone,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';

const ITEMS = [
  {
    icon: UserCircle,
    title: 'A headline that says who you help',
    why: 'Visitors decide in seconds whether they’re in the right place. Lead with the people and problems you treat — not your practice name.',
    do: 'Example: “Psychiatric care for adults with anxiety, depression, and ADHD — accepting new patients.”',
  },
  {
    icon: Stethoscope,
    title: 'A real, warm photo of you',
    why: 'Psychiatric care is deeply personal. A genuine provider photo lowers anxiety and builds trust faster than any logo.',
    do: 'Use a clear, friendly headshot — approachable beats formal. Avoid stock photos of strangers.',
  },
  {
    icon: Award,
    title: 'Credentials front and center',
    why: 'Credibility is the #1 driver of first contact in psychiatry. Patients and referrers want to know you’re qualified before anything else.',
    do: 'Show your license (PMHNP-BC), years of experience, and any specialties near the top of the page.',
  },
  {
    icon: Stethoscope,
    title: 'Clear services and conditions treated',
    why: 'People search by problem. If your site doesn’t name their condition, they assume you don’t treat it.',
    do: 'List conditions (anxiety, depression, bipolar, ADHD, PTSD) and services (evaluation, medication management, telehealth).',
  },
  {
    icon: CreditCard,
    title: 'Insurance and fees, stated plainly',
    why: 'Cost and coverage are the biggest silent objections. Answering them up front removes the top reason people don’t reach out.',
    do: 'Say which insurances you accept (or that you’re private-pay), and give a general fee range where you can.',
  },
  {
    icon: Route,
    title: 'What to expect on the first visit',
    why: 'Fear of the unknown stops people from booking. A short “what happens next” section makes starting feel safe.',
    do: 'Walk through the first appointment in 3–4 simple steps, from booking to follow-up.',
  },
  {
    icon: Star,
    title: 'Social proof and ratings',
    why: 'Testimonials and review signals reassure hesitant visitors that others trusted you and were glad they did.',
    do: 'Add a few short, permission-based testimonials or a rating badge — keep them authentic and specific.',
  },
  {
    icon: MousePointerClick,
    title: 'One clear call to action — everywhere',
    why: 'A confused visitor never books. Every screen should make the next step obvious and effortless.',
    do: 'Use one primary action (“Book an appointment”) repeated through the page, and make sure it works on mobile.',
  },
];

export function ChecklistClient() {
  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      {/* Nav (hidden on print) */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#fcfcfc]/85 backdrop-blur print:hidden">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/practice-websites" aria-label="NP Sprout practice websites" className="brand-hover flex items-center">
            <BrandLogo animated className="h-7 sm:h-8 w-auto" />
          </Link>
          <Link href="/?getstarted=1&intent=website">
            <Button className="bg-[#23864f] hover:bg-[#1c6d41] text-white text-xs sm:text-sm rounded-lg px-4">Build my website</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-[#23864f] text-white print:bg-white print:text-[#181e25]">
        <div className="max-w-3xl mx-auto px-4 py-14 sm:py-20 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 mb-5 print:hidden">
            <GraduationCap className="w-3.5 h-3.5" /> Free checklist
          </span>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">The Converting Psychiatric Website Checklist</h1>
          <p className="mt-4 text-white/80 print:text-muted-foreground max-w-xl mx-auto">
            Eight things every psychiatric practice website needs to turn visitors into booked patients. Print it, save it, or use it as you build.
          </p>
          <div className="mt-6 print:hidden">
            <Button onClick={() => window.print()} variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 rounded-xl">
              <Printer className="w-4 h-4 mr-1.5" /> Print or save as PDF
            </Button>
          </div>
        </div>
      </section>

      {/* Checklist */}
      <section className="max-w-3xl mx-auto px-4 py-14 sm:py-16">
        <div className="space-y-4">
          {ITEMS.map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="rounded-2xl bg-white border border-black/5 shadow-sm p-5 sm:p-6 flex gap-4 break-inside-avoid">
                <div className="shrink-0">
                  <div className="w-10 h-10 rounded-xl bg-[#23864f]/8 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#23864f]" />
                  </div>
                  <div className="mt-2 text-center text-xs font-bold text-[#23864f]">{i + 1}</div>
                </div>
                <div className="flex-1">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#23864f] shrink-0 mt-0.5" />
                    <h3 className="font-semibold text-[#181e25]">{item.title}</h3>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.why}</p>
                  <p className="mt-2 text-sm text-[#181e25]/80 leading-relaxed"><span className="font-medium text-[#23864f]">Do this: </span>{item.do}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tie to academy + CTA */}
        <div className="mt-10 grid sm:grid-cols-2 gap-4 print:hidden">
          <div className="rounded-2xl border border-black/5 bg-white shadow-sm p-6">
            <div className="flex items-center gap-2 text-[#23864f]">
              <GraduationCap className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">Go deeper</span>
            </div>
            <h3 className="mt-2 font-semibold">Your Practice Website: What Actually Matters</h3>
            <p className="mt-1 text-sm text-muted-foreground">The academy course that unpacks each of these in depth, with examples.</p>
            <Link href="/academy/practice-website" className="inline-flex items-center gap-1 mt-3 text-sm font-medium text-[#23864f] hover:underline">
              Open the course <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="rounded-2xl bg-[#23864f] text-white shadow-sm p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-white/80">
                <Smartphone className="w-5 h-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">Skip the checklist</span>
              </div>
              <h3 className="mt-2 font-semibold">Get a site with all 8 built in</h3>
              <p className="mt-1 text-sm text-white/80">Our templates handle every item on this list — launch in about 5 minutes.</p>
            </div>
            <Link href="/?getstarted=1&intent=website" className="mt-4">
              <Button className="bg-white text-[#23864f] hover:bg-gray-100 rounded-xl w-full font-semibold">
                Build my website <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/5 bg-[#fcfcfc] print:hidden">
        <div className="max-w-4xl mx-auto px-4 py-8 text-center text-sm text-gray-500">
          <Link href="/practice-websites" className="hover:text-[#23864f]">← Back to practice websites</Link>
        </div>
      </footer>
    </div>
  );
}
