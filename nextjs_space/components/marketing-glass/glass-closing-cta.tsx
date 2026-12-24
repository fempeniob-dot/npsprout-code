'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useInView } from 'react-intersection-observer'

export function GlassClosingCta({ aside }: { aside?: React.ReactNode }) {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.15 })

  return (
    <section className="px-5 pb-16 pt-4 sm:px-6 lg:pb-[112px]">
      <div
        ref={ref}
        className={`mx-auto grid max-w-[1200px] items-center gap-10 rounded-[28px] bg-forest px-7 py-12 transition-all duration-700 sm:px-10 lg:grid-cols-12 lg:rounded-[32px] lg:px-16 lg:py-16 ${
          inView ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <div className={aside ? 'lg:col-span-7' : 'lg:col-span-12 lg:text-center'}>
          <h2 className="font-display text-[2.25rem] font-medium leading-[1.06] tracking-[-0.025em] text-white sm:text-[2.75rem] lg:text-[3rem]">
            Your next patient is{' '}
            <span className="font-serif font-normal italic text-clay-light sm:text-[3.1rem] lg:text-[3.375rem]">a referral away.</span>
          </h2>
          <p className={`mt-5 max-w-[560px] text-[17px] leading-[1.65] text-white/75 ${aside ? '' : 'lg:mx-auto'}`}>
            Publish your practice site and start your first week of introductions today. Free, no card, and live before your next appointment.
          </p>
          <div className={`mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7 ${aside ? '' : 'lg:justify-center'}`}>
            <Link
              href="/?getstarted=1&tab=signup"
              className="btn-lit inline-flex h-12 items-center justify-center rounded-full bg-primary px-8 text-[15.5px] font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Start free
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-2 text-[15.5px] font-medium text-white/85 transition-colors hover:text-white"
            >
              See how it works
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <p className={`mt-6 text-sm text-white/55 ${aside ? '' : 'lg:mx-auto'}`}>
            Free plan, no card. Cancel any time, and the patients you brought in stay yours.
          </p>
        </div>
        {aside ? <div className="lg:col-span-5 lg:border-l lg:border-forest-2 lg:pl-10">{aside}</div> : null}
      </div>
    </section>
  )
}
