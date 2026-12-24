'use client';
import Link from 'next/link';
import { MAIL_CREDIT_PACKAGES, MAIL_PER_DIEM_NOTE, MAIL_CREDIT_DESCRIPTION, mailMoney } from '@/lib/mail/credit-catalog';
export function MailCreditPackages({ signedIn }: { signedIn: boolean }) {
  return <section className="mt-10 rounded-2xl bg-white p-6 text-slate-900 shadow-sm sm:p-8" aria-label="Handwritten mail credit packages">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-xl font-semibold tracking-tight">More handwritten mail, only when you need it*</h3><p className="mt-2 max-w-2xl text-sm text-slate-600">Free includes one welcome mail credit. Pro includes 25 per calendar quarter, with no rollover. Both can buy extra mail credits at $3.72 USD each.</p></div><Link href={signedIn ? '/mail-credits' : '/?getstarted=1'} className="rounded-lg bg-[#23864f] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1c6d41]">{signedIn ? 'Manage mail credits' : 'Sign in to buy credits'}</Link></div>
    <p className="mt-4 text-sm text-slate-600">{MAIL_CREDIT_DESCRIPTION}</p>
    <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{MAIL_CREDIT_PACKAGES.map(pkg => <div key={pkg.id} className="rounded-xl bg-slate-50 p-4"><p className="text-sm font-semibold">{pkg.credits} credits</p><p className="mt-2 text-2xl font-semibold tracking-tight">{mailMoney(pkg.priceCents)}</p><p className="mt-1 text-xs text-slate-600">USD · one-time purchase</p></div>)}</div>
    <p className="mt-5 text-sm leading-relaxed text-slate-600">{MAIL_PER_DIEM_NOTE}</p>
  </section>;
}
