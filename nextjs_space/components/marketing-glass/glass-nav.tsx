'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { GlidePill } from '@/components/ui/glide-pill'

const navLinks = [
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Websites', href: '/practice-websites' },
  { label: 'Referrals', href: '/referral-network' },
  { label: 'Handwritten Mail', href: '/referral-network#cards' },
  { label: 'Testimonials', href: '/testimonials' },
  { label: 'Academy', href: '/academy' },
  { label: 'Pricing', href: '/pricing' },
]

export function GlassNav() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const navRef = useRef<HTMLElement>(null)

  const isActive = (href: string) => pathname === href

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-5 sm:px-6 lg:h-[76px]">
        <Link className="brand-hover flex min-h-[44px] items-center" href="/" aria-label="NP Sprout home">
          <BrandLogo animated className="h-8 w-auto sm:h-9" />
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav ref={navRef} className="relative isolate hidden items-center gap-1 xl:flex" aria-label="Main">
            <GlidePill
              containerRef={navRef}
              itemSelector="a"
              activeSelector='a[aria-current="page"]'
              className="rounded-full bg-mist ring-1 ring-line-sage"
            />
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={`relative z-[1] rounded-full px-3 py-2 text-[14.5px] font-medium transition-colors duration-200 hover:text-forest ${
                  isActive(link.href) ? 'text-forest' : 'text-ink/75'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/?getstarted=1&tab=login"
            className="hidden h-10 items-center px-3 text-[14.5px] font-medium text-ink/80 transition-colors hover:text-forest sm:inline-flex"
          >
            Log in
          </Link>
          <Link
            href="/?getstarted=1&tab=signup"
            className="hidden h-10 items-center rounded-full border border-forest/25 bg-white px-5 text-[14.5px] font-semibold text-forest transition-colors hover:border-forest/50 sm:inline-flex"
          >
            Start free
          </Link>
          <button
            aria-label="Menu"
            aria-expanded={open}
            className="flex h-11 w-11 items-center justify-center rounded-full text-forest/80 hover:bg-mist hover:text-forest xl:hidden"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="animate-rise-in border-t border-line bg-paper px-5 py-4 xl:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium transition-colors hover:bg-mist hover:text-forest ${
                  isActive(link.href) ? 'bg-mist text-forest' : 'text-ink/80'
                }`}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/?getstarted=1&tab=login"
              className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-ink/80 transition-colors hover:text-forest"
              onClick={() => setOpen(false)}
            >
              Log in
            </Link>
            <Link
              href="/?getstarted=1&tab=signup"
              onClick={() => setOpen(false)}
              className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-full border border-forest/25 bg-white px-4 text-sm font-semibold text-forest"
            >
              Start free
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}
