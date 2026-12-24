'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Caveat } from 'next/font/google';
import { ArrowRight, Check, CheckCircle2, Mail, PenTool, ShieldCheck } from 'lucide-react';

const handwriting = Caveat({ subsets: ['latin'], weight: ['400'], display: 'swap' });

export const MAIL_EXAMPLES = [
  {
    label: 'Introduction',
    purpose: 'Start a conversation with a nearby clinician.',
    message: "Hello Dr. Rivera,\n\nI'm reaching out to introduce my practice and learn more about yours. I would welcome a conversation about how we can stay connected.\n\nWarmly,\nAlex Morgan",
  },
  {
    label: 'Follow-up',
    purpose: 'Reconnect after your first introduction.',
    message: 'Hello Dr. Rivera,\n\nA short note to follow up on my introduction. If a brief conversation would be useful, I would be glad to learn more about your practice and share how to reach mine.\n\nWarmly,\nAlex Morgan',
  },
  {
    label: 'Thank-you',
    purpose: 'Show appreciation for a professional connection.',
    message: 'Hello Dr. Rivera,\n\nThank you for taking the time to connect. I appreciate the opportunity to learn about your practice and look forward to staying in touch.\n\nWarmly,\nAlex Morgan',
  },
] as const;

export const MAIL_STEPS = [
  { label: 'Practice', title: 'Choose your recipient', text: 'Select a practice from your referral contacts, or add a specific person.' },
  { label: 'Message', title: 'Make it your own', text: 'Write your note, start from a template, or use an AI draft for an individual recipient.' },
  { label: 'Preview', title: 'See your note', text: 'Review the card-and-envelope mockup and your selected handwriting sample.' },
  { label: 'Addresses', title: 'Confirm the details', text: 'Check the recipient and return addresses. Saving an address does not send mail.' },
  { label: 'Review & send', title: 'You give the go-ahead', text: 'Review the credit requirement and check the approval box before sending.' },
] as const;

const CTA_CLASS = 'inline-flex h-12 items-center justify-center gap-2 rounded-full border border-forest/25 bg-white px-6 text-[15px] font-medium text-forest transition hover:border-forest/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4';
const MAIL_TILE = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay-deep';

/** An interactive illustration, deliberately not presented as a live order or a product screenshot. */
export function MailMessagePreview({ interactive = false }: { interactive?: boolean }) {
  const [selected, setSelected] = useState(0);
  const example = MAIL_EXAMPLES[selected];
  return (
    <div className="min-w-0 overflow-hidden rounded-[28px] border border-line bg-white p-6 text-forest shadow-lift sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-3"><span className={MAIL_TILE}><Mail className="h-4 w-4" aria-hidden="true" /></span><span className="font-display text-[17px] font-medium text-forest">Handwritten Mail</span></span>
        <span className="rounded-full border border-line px-3 py-1 text-[12px] font-medium text-ink-muted">Illustrative preview</span>
      </div>
      {interactive && (
        <div className="pt-6">
          <p className="mb-2 text-xs font-medium text-ink-muted">Try a sample message</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sample message type">
            {MAIL_EXAMPLES.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)} className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${selected === index ? 'bg-forest text-white' : 'border border-line bg-white text-forest hover:bg-mist'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="relative mt-7" aria-live={interactive ? 'polite' : undefined} aria-atomic="true">
        <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border border-[#E8DDCB] bg-[#F3ECE1]" />
        <div className="relative -rotate-[0.6deg] rounded-2xl border border-[#ECE3D3] bg-[#FFFDF8] px-6 py-7 sm:px-10 sm:py-9">
          <span aria-hidden="true" className="absolute right-5 top-5 flex h-14 w-12 items-center justify-center rounded-[4px] border-2 border-dashed border-clay/60 text-clay"><PenTool className="h-4 w-4" /></span>
          <p className={`${handwriting.className} whitespace-pre-wrap break-words pr-10 text-[24px] leading-[1.3] text-forest sm:text-[27px]`}>{example.message}</p>
        </div>
      </div>
      {interactive && <p className="mt-5 text-xs leading-relaxed text-ink-muted">{example.purpose}</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Recipient</p>
          <p className="mt-1 text-[15px] font-medium text-forest">To: Dr. Rivera</p>
          <p className="mt-1 flex items-start gap-1.5 text-[12.5px] text-primary"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />Recipient address confirmed before sending</p>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-line-sage bg-[#F1F7F3] p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-[14px] leading-snug text-ink">Nothing is sent without your final approval.</p>
        </div>
      </div>
      <p className="mt-5 text-[12px] leading-relaxed text-ink-muted">Fictional names and sample copy. Visual approximation, not a production proof. Actual handwriting and layout vary.</p>
    </div>
  );
}

export function HandwrittenMailSpotlight() {
  return (
    <section id="handwritten-mail" aria-labelledby="handwritten-mail-heading" className="relative scroll-mt-28 border-y border-line-sage bg-mist">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-[112px]">
        <div className="lg:pr-6">
          <h2 id="handwritten-mail-heading" className="font-display text-[2.125rem] font-medium leading-[1.1] tracking-[-0.025em] text-forest sm:text-[2.5rem] lg:text-[2.75rem]">Make your next introduction personal—<span className="font-serif font-normal italic text-clay sm:text-[2.75rem] lg:text-[3rem]">with handwritten mail.</span></h2>
          <p className="mt-6 text-[17px] leading-[1.7] text-ink/80">Your website helps people learn about your practice. A handwritten note gives you another way to introduce it. Choose a referral contact or add someone you know, write your message, and approve a real-pen notecard to be mailed for you.</p>
          <ul className="mt-8 space-y-4 text-[16px] text-ink">
            {[
              { text: 'Written with a robotic pen in real ink', Icon: PenTool },
              { text: 'A physical notecard, mailed in an envelope', Icon: Mail },
              { text: 'Your message. Your recipients. Your approval.', Icon: CheckCircle2 },
            ].map(({ text, Icon }) => <li key={text} className="flex items-center gap-4"><span className={MAIL_TILE}><Icon className="h-4 w-4" aria-hidden="true" /></span>{text}</li>)}
          </ul>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Link href="/referral-network#cards" className={CTA_CLASS}>See how it works</Link>
            <Link href="/referral-network#mail-examples" className="inline-flex min-h-12 items-center gap-1.5 text-[15px] font-medium text-primary hover:text-brand-700">Explore sample messages <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <p className="mt-8 max-w-[480px] text-[13.5px] leading-relaxed text-ink-muted">Part of your referral toolkit, alongside your website and directory listings. Mailed cards use your account’s allowance or credits.</p>
        </div>
        <MailMessagePreview />
      </div>
    </section>
  );
}

function ProviderMailSample() {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="min-w-0">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-[#ece6dc] p-5">
        {failed ? <p role="status" className="max-w-xs text-center text-sm text-[#6b655c]">The provider sample is unavailable. You can view it on Handwrite.io using the source link below.</p> : (
          <Image src="https://cdn.abacus.ai/images/e34b90d7-a56f-4368-a33c-8fc597e71b2a.png" alt="Handwrite.io provider sample: a white handwritten notecard in blue ink with its stamped envelope" fill sizes="(max-width: 1024px) 100vw, 560px" className="object-contain p-5" onError={() => setFailed(true)} />
        )}
      </div>
      <figcaption className="mt-3 text-xs leading-relaxed text-[#6b655c]">Real-pen card and envelope shown by <a href="https://www.handwrite.io/" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1c6d41] underline underline-offset-2">Handwrite.io</a>, our fulfillment provider. Provider business sample, not an NP Sprout customer mailing or an available card template.</figcaption>
      <div className="mt-6 rounded-2xl bg-[#f3faf6] p-5">
        <p className="font-display text-lg font-semibold text-[#14362a]">Personal doesn’t have to mean doing it all yourself.</p>
        <p className="mt-2 text-sm leading-relaxed text-[#6b655c]">You choose the words and approve the send. The fulfillment provider writes the card with a robotic pen and mails it in an envelope. Review order progress in your mail history; mailing is not a guarantee of delivery or a reply.</p>
      </div>
    </figure>
  );
}

export function HandwrittenMailDetails() {
  return (
    <section id="cards" aria-labelledby="mail-detail-heading" className="relative scroll-mt-28">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-24">
        <div className="max-w-3xl">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#1c6d41]"><PenTool className="h-4 w-4" /> Handwritten mail for your practice</p>
          <h2 id="mail-detail-heading" className="mt-4 font-display text-3xl font-bold leading-[1.08] tracking-tight text-[#14362a] sm:text-4xl lg:text-5xl">From your screen<span className="font-serif font-normal italic text-[#1c6d41]"> to their mailbox.</span></h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#6b655c]">Make a first introduction, follow up, or thank someone for connecting. Write a personal note without managing the pen, envelope, and postage yourself.</p>
          <a href="#mail-steps" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#1c6d41] underline underline-offset-4">See how it works <ArrowRight className="h-4 w-4" /></a>
        </div>
        <div id="mail-examples" className="mt-10 grid scroll-mt-28 items-start gap-8 lg:grid-cols-2 lg:gap-10">
          <ProviderMailSample />
          <div><MailMessagePreview interactive /><p className="mt-3 text-xs leading-relaxed text-[#6b655c]">Examples are starting points for your own message, not a promise of a response. Keep patient details out of outreach.</p></div>
        </div>
        <div id="mail-steps" className="mt-16 scroll-mt-28">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1c6d41]">The same guided process inside your account</p><h3 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#14362a] sm:text-3xl">Five steps. You’re in control.</h3></div>
            <span className="inline-flex items-center gap-2 text-xs font-medium text-[#6b655c]"><ShieldCheck className="h-4 w-4 text-[#23864f]" /> No automatic send</span>
          </div>
          <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {MAIL_STEPS.map((step, i) => <li key={step.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#e3f4ea]"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e3f4ea] text-sm font-bold text-[#1c6d41]">{i + 1}</span><p className="mt-4 text-xs font-semibold text-[#1c6d41]">{step.label}</p><h4 className="mt-1 font-display text-base font-semibold text-[#14362a]">{step.title}</h4><p className="mt-2 text-sm leading-relaxed text-[#6b655c]">{step.text}</p></li>)}
          </ol>
        </div>
        <div className="mt-8 flex flex-col gap-6 rounded-2xl bg-[#14362a] p-6 text-white sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl"><p className="flex items-center gap-2 font-display text-xl font-semibold"><Check className="h-5 w-5 shrink-0 text-[#a7dfc1]" /> Ready when you are—not before.</p><p className="mt-3 text-sm leading-relaxed text-white/85">Create an account to prepare your note. Sending uses your available mail allowance or credits; review the requirement in the app before you approve. Fulfillment and postal timing vary.</p></div>
          <div className="flex shrink-0 flex-col items-start gap-3"><Link href="/?getstarted=1&intent=referrals" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#14362a] transition hover:bg-[#e3f4ea]">Start with my first note <ArrowRight className="h-4 w-4" /></Link><Link href="/pricing" className="inline-flex min-h-10 items-center text-sm font-medium text-white underline underline-offset-4 hover:text-[#a7dfc1]">View current plans</Link></div>
        </div>
      </div>
    </section>
  );
}
