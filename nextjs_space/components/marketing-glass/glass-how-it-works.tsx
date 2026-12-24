'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { useInView } from 'react-intersection-observer'

const steps = [
  {
    num: '01',
    title: 'Build the referral relationships that fill your schedule',
    desc: "The therapists, primary care offices, OBs, and hospital discharge planners near you regularly need someone to send psych patients to, and most don't have a go-to person. We find them, sort them by how close they are, and draft the introduction for you. You just decide when to hit send. It reads like one clinician writing to another, because it is.",
  },
  {
    num: '02',
    title: 'Be the obvious choice when someone looks you up',
    desc: "When a therapist gives your name, the patient Googles you. We make sure what they find does the work: a real practice website, and a Psychology Today profile set up as a conversion page. Clear niche, warm photo, right ZIP codes, your insurance, not a half-empty listing. This is where a strong niche pays off: specialists get remembered and referred.",
  },
  {
    num: '03',
    title: "See what's actually sending you patients",
    desc: "Almost no one in private practice tracks where their patients come from, so they keep guessing. We log every inquiry and show you the source: this referral partner, that directory, your website. So you spend your fifteen minutes on what's working and drop what isn't.",
  },
]

const badges = ['Licensed in Massachusetts', 'Accepts Aetna & BCBS', 'Telehealth available']
const specialties = ['Medication management', 'ADHD evaluation', 'Anxiety & depression']

function MiniPracticeCard() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#14362a]/10 bg-white shadow-[0_30px_60px_-30px_rgba(35,134,79,0.35)]">
      <div className="flex items-center gap-1.5 border-b border-[#14362a]/[0.06] bg-[#e3f4ea] px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-[#14362a]/15" />
        <span className="h-2 w-2 rounded-full bg-[#14362a]/15" />
        <span className="h-2 w-2 rounded-full bg-[#14362a]/15" />
        <span className="ml-2 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded bg-white px-2 py-0.5 text-[10px] tabular-nums text-[#14362a]/70">
          lakesidemindhealth.com
        </span>
      </div>
      <div className="flex items-center justify-between border-b border-[#14362a]/[0.06] px-5 py-2.5">
        <span className="text-[11px] font-semibold tracking-tight text-[#14362a]">Lakeside Mind Health</span>
        <div className="hidden items-center gap-3 text-[9px] text-[#14362a]/70 sm:flex">
          <span>About</span>
          <span>Services</span>
          <span>Insurance</span>
          <span>FAQ</span>
          <span className="rounded-full bg-[#23864f] px-2 py-0.5 text-[9px] font-medium text-white">Book</span>
        </div>
      </div>
      <div className="bg-gradient-to-br from-[#e3f4ea] via-white to-white px-5 pb-5 pt-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#1c6d41] to-[#23864f] text-[9px] font-bold text-white">
            MC
          </span>
          <div className="leading-tight">
            <p className="text-[10px] font-semibold text-[#14362a]">Maya Chen, PMHNP-BC</p>
            <p className="text-[8px] text-[#14362a]/70">Accepting new patients</p>
          </div>
        </div>
        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#23864f]">Psychiatric care · Bourne, MA</p>
        <p className="mt-2 font-display text-[19px] font-bold leading-[1.15] tracking-tight text-[#14362a]">
          Thoughtful psychiatric care, in person or by video.
        </p>
        <p className="mt-2 max-w-[34ch] text-[10px] leading-relaxed text-[#14362a]/65">
          Maya Chen, PMHNP-BC. Medication management and evaluations for adults, with appointments that start on time.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-md bg-[#23864f] px-2.5 py-1.5 text-[10px] font-medium text-white">Book a consultation</span>
          <span className="rounded-md border border-[#14362a]/15 px-2.5 py-1.5 text-[10px] font-medium text-[#14362a]/80">Call the office</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#14362a]/[0.06] pt-3 text-[9px] text-[#14362a]/70">
          {badges.map((b) => (
            <span key={b} className="inline-flex items-center gap-1">
              <Check className="h-2.5 w-2.5 text-[#23864f]" /> {b}
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 divide-x divide-[#14362a]/[0.06] border-t border-[#14362a]/[0.06]">
        {specialties.map((s) => (
          <div key={s} className="px-3 py-2.5 text-[9px] font-medium leading-snug text-[#14362a]/75">{s}</div>
        ))}
      </div>
    </div>
  )
}

export function GlassHowItWorks() {
  const [active, setActive] = useState(0)
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.1 })

  return (
    <section id="how" className="section-frame ambient-cream flex items-center border-t border-white/40">
      <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div
            ref={ref}
            className={`lg:col-span-5 transition-all duration-700 ${inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
          >
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/70">How it works</p>
            <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#14362a] sm:text-4xl">
              Three things fill a private practice. We do all three with you.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#14362a]/65">
              Most psychiatric NPs get patients from referral relationships and from patients who search, not from ads or cold email. So that&apos;s exactly what we build, in the order that actually works. Fifteen minutes a day, no marketing background needed.
            </p>

            <div className="mt-10 space-y-1">
              {steps.map((step, i) => {
                const isActive = i === active
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActive(i)}
                    className={`group relative block w-full rounded-lg border-l-2 py-5 pl-5 pr-4 text-left transition-colors ${
                      isActive ? 'border-[#23864f] bg-white/70' : 'border-[#14362a]/10 hover:border-[#14362a]/30 hover:bg-white/40'
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`font-display text-sm font-semibold tabular-nums ${
                          isActive ? 'text-[#23864f]' : 'text-[#14362a]/40'
                        }`}
                      >
                        {step.num}
                      </span>
                      <div>
                        <h3
                          className={`font-display text-xl font-semibold tracking-tight sm:text-2xl ${
                            isActive ? 'text-[#14362a]' : 'text-[#14362a]/70'
                          }`}
                        >
                          {step.title}
                        </h3>
                        {isActive && (
                          <p className="mt-3 block max-w-[38rem] text-base leading-relaxed text-[#14362a]/65">
                            {step.desc}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            className={`lg:col-span-6 lg:col-start-7 transition-all duration-700 delay-200 ${inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
          >
            <div className="lg:sticky lg:top-28">
              <MiniPracticeCard />
              <p className="mt-4 text-center text-sm text-[#14362a]/70">
                Your practice website, live today · <span className="italic">Fictional practice</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
