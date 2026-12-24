import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';
import { ArrowLeft, ArrowRight, Check, Minus } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Listing services vs. owning your growth | NP Sprout',
  description:
    'An honest, side-by-side comparison of done-for-you directory listing services and NP Sprout for solo psychiatric nurse practitioners.',
};

interface Row {
  label: string;
  them: string;
  us: string;
  usWins?: boolean;
}

const ROWS: Row[] = [
  {
    label: 'What you get',
    them: 'Your profile pushed to directories.',
    us: 'A website you own, a referral pipeline you run, and a curriculum that teaches you why.',
    usWins: true,
  },
  {
    label: 'Who does the work',
    them: 'Their team, on their schedule.',
    us: 'You, in about 15 minutes a day, with the drafts written for you.',
  },
  {
    label: 'Time to first result',
    them: 'Typically an audit within a day and a website in about two weeks (published turnarounds).',
    us: 'Website live in minutes. First referral outreach drafted today.',
    usWins: true,
  },
  {
    label: 'Built for',
    them: 'Therapists, counselors, and PMHNPs together.',
    us: 'PMHNPs only. Every template, script, and lesson assumes you prescribe.',
    usWins: true,
  },
  {
    label: 'Creates new demand?',
    them: 'No. It captures people who are already searching your name or specialty.',
    us: 'Yes. Referral relationships and handwritten mail bring you patients who never searched.',
    usWins: true,
  },
  {
    label: 'When you cancel',
    them: 'Listings go stale and the know-how leaves with the vendor.',
    us: 'Your site, your relationships, and your skills stay with you.',
    usWins: true,
  },
  {
    label: 'Directory listings',
    them: 'Yes. This is their core service.',
    us: 'Live: a free Google visibility audit, copy written from your profile for every directory, tracked booking links, and done-for-you Google, Apple, Bing and Zocdoc setup on Pro — all in your name.',
    usWins: true,
  },
];

export default function CompareListingServicesPage() {
  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex min-h-11 items-center">
            <BrandLogo animated className="h-7 w-auto" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f3ee] px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#efe9e0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#23864f]">Honest comparison</p>
        <h1 className="font-display mt-3 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
          Listing-management services vs. owning your own growth
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
          Done-for-you directory plans are a real service and they do what they say: they keep your
          name accurate across directories. Here is where that stops, and where NP Sprout
          starts. Every line below is either published by those services or true of ours.
        </p>

        {/* Desktop table */}
        <div className="mt-10 hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#f6f3ee] text-left">
                <th className="w-[22%] px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500" />
                <th className="w-[39%] px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Listing-management services
                </th>
                <th className="w-[39%] px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#23864f]">
                  NP Sprout
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="px-5 py-5 text-left align-top font-semibold text-slate-800">
                    {row.label}
                  </th>
                  <td className="px-5 py-5 align-top text-slate-600">{row.them}</td>
                  <td className="px-5 py-5 align-top text-slate-800">
                    <span className="flex items-start gap-2">
                      {row.usWins ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
                      ) : (
                        <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span>{row.us}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="mt-8 space-y-4 md:hidden">
          {ROWS.map((row) => (
            <div key={row.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="font-semibold text-slate-900">{row.label}</p>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Listing services</p>
                  <p className="mt-1 text-slate-600">{row.them}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#23864f]">NP Sprout</p>
                  <p className="mt-1 text-slate-800">{row.us}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-6 text-xs leading-relaxed text-slate-500">
          We name no specific company here on purpose. The left column describes the category as those
          services publicly describe themselves. Being found by name is table stakes, and the Academy
          teaches you to do it yourself for free.
        </p>

        <div className="mt-12 flex flex-col gap-3 rounded-2xl bg-[#23864f] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="font-display text-xl font-bold">Start with what you can own.</p>
            <p className="mt-1 text-sm text-white/80">Free account. Website live in minutes. No card required.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/visibility-check"
              className="inline-flex items-center justify-center rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Run a free visibility check
            </Link>
            <Link
              href="/?getstarted=1"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#23864f] hover:bg-[#f6f3ee]"
            >
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
