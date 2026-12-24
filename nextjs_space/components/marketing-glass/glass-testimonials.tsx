'use client'

import Image from 'next/image'
import { Quote, Star } from 'lucide-react'
import { useInView } from 'react-intersection-observer'

type Testimonial = {
  name: string
  role: string
  location: string
  quote: string
  thumbnail: string
}

const testimonials: Testimonial[] = [
  {
    name: 'Dana Whitfield',
    role: 'PMHNP, private practice',
    location: 'Columbus, OH',
    quote:
      'I went from three referral sources to a waitlist in about four months. I finally understand where my patients actually come from.',
    thumbnail: 'https://cdn.abacus.ai/images/9997b227-eba2-483b-a00b-e7e345e45a9b.png',
  },
  {
    name: 'Kevin Nakamura',
    role: 'PMHNP, telehealth',
    location: 'Seattle, WA',
    quote:
      'My old site was a digital business card. Now it reads like a real practice, and referrers actually send people to it.',
    thumbnail: 'https://cdn.abacus.ai/images/37983bca-a796-49f5-97c2-8c26ccbfa9e1.png',
  },
  {
    name: 'Margaret Ellison',
    role: 'PMHNP, group practice',
    location: 'Portland, ME',
    quote:
      'After thirty years I thought I knew how to fill a schedule. The referral playbook taught me things nobody in my program ever did.',
    thumbnail: 'https://cdn.abacus.ai/images/141ca718-05e1-44ca-82ba-36ae2c4ff03f.png',
  },
  {
    name: 'Marco Reyes',
    role: 'PMHNP, solo practice',
    location: 'Austin, TX',
    quote:
      'The first week checklist took the guesswork out of launching. I stopped overthinking and started seeing patients.',
    thumbnail: 'https://cdn.abacus.ai/images/664c1799-ed78-4378-be4e-aed407b0dee2.png',
  },
  {
    name: 'Priya Anand',
    role: 'PMHNP, private practice',
    location: 'Raleigh, NC',
    quote:
      'Niching down felt risky. It turned out to be the reason my calendar fills faster than the generalists around me.',
    thumbnail: 'https://cdn.abacus.ai/images/825ab068-979f-444a-b874-dbcba7c7693e.png',
  },
  {
    name: 'Tom Bergstrom',
    role: 'PMHNP, private practice',
    location: 'Minneapolis, MN',
    quote:
      'I never wanted an agency pitch. I wanted a system I could run myself. That is exactly what this is.',
    thumbnail: 'https://cdn.abacus.ai/images/0962be37-4b56-4e54-885d-8e9886f20fcf.png',
  },
]

export function GlassTestimonials() {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.1 })

  return (
    <section id="testimonials" className="ambient-light border-t border-[#14362a]/10">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#23864f]">Reviews and Testimonials</p>
          <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#14362a] sm:text-4xl">
            Don&rsquo;t take our word for it.{' '}
            <span className="font-serif font-normal italic text-[#23864f]">Take theirs.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#14362a]/65">
            Real psychiatric nurse practitioners on what changed when they stopped guessing and started running a referral-based practice.
          </p>
        </div>

        <div
          ref={ref}
          className={`mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 transition-all duration-700 ${
            inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          }`}
        >
          {testimonials.map((t) => (
            <figure
              key={t.name}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/50 bg-white/60 backdrop-blur-2xl shadow-[0_20px_50px_-25px_rgba(35,134,79,0.25)] transition-all duration-300 hover:-translate-y-1 hover:border-white/70 hover:shadow-[0_30px_60px_-30px_rgba(35,134,79,0.4)]"
            >
              <div className="relative aspect-[4/3] w-full bg-[#14362a]">
                <Image
                  src={t.thumbnail}
                  alt={`${t.name}, ${t.role} in ${t.location}`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14362a] via-[#14362a]/45 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-[#14362a] p-4 text-left">
                  <p className="font-display text-base font-semibold leading-tight text-white">{t.name}</p>
                  <p className="mt-0.5 text-xs text-white/95">
                    {t.role} &middot; {t.location}
                  </p>
                </figcaption>
              </div>

              <blockquote className="relative flex flex-1 flex-col p-6">
                <div className="flex items-center gap-1 text-[#23864f]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <Quote className="mt-4 h-5 w-5 shrink-0 fill-[#23864f]/15 text-[#23864f]/40" aria-hidden="true" />
                <p className="mt-3 text-[15px] leading-relaxed text-[#14362a]/80">{t.quote}</p>
              </blockquote>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
