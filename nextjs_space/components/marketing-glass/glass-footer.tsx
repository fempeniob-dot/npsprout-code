import Link from 'next/link'
import { BrandLogo } from '@/components/brand-logo'

const footerColumns = [
  {
    heading: 'Product',
    links: [
      { label: 'Practice websites', href: '/practice-websites' },
      { label: 'Referral network', href: '/referral-network' },
      { label: 'Directory listings', href: '/directory-listings' },
    ],
  },
  {
    heading: 'Learn',
    links: [
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Growth Academy', href: '/academy' },
      { label: 'Testimonials', href: '/testimonials' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'Pricing', href: '/pricing' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
]

export function GlassFooter() {
  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-16 sm:px-6 lg:pt-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-5">
            <Link href="/" className="brand-hover inline-flex rounded-2xl bg-white px-4 py-3" aria-label="NP Sprout home">
              <BrandLogo className="h-8 w-auto" />
            </Link>
            <p className="mt-6 max-w-[360px] text-[15px] leading-relaxed text-white/70">
              A website, a referral list, and a free Academy. Built only for psychiatric nurse practitioners.
            </p>
          </div>
          <nav className="grid grid-cols-2 gap-6 text-[14.5px] sm:grid-cols-3 lg:col-span-7" aria-label="Footer">
            {footerColumns.map((col) => (
              <div key={col.heading}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/50">{col.heading}</p>
                <ul className="mt-4 space-y-3 text-white/80">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-forest-2 pt-6 text-[13px] text-white/50 sm:flex-row sm:items-center sm:justify-between lg:mt-16">
          <p>© 2026 NP Sprout. All rights reserved.</p>
          <p>Made for PMHNPs in independent practice.</p>
        </div>
      </div>
    </footer>
  )
}
