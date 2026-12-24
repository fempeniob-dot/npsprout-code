import { Check, MapPin, Sparkles, Send, Sun } from 'lucide-react';

/**
 * CSS-only illustration of a practice website built with the product.
 * Fictional practice, no invented metrics.
 */
export function PracticeSiteMock() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-[0_30px_60px_-30px_rgba(7,68,105,0.35)]">
      {/* browser chrome */}
      <div className="flex items-center gap-1.5 border-b border-[#181e25]/[0.06] bg-[#f6f7f8] px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-[#181e25]/15" />
        <span className="h-2 w-2 rounded-full bg-[#181e25]/15" />
        <span className="h-2 w-2 rounded-full bg-[#181e25]/15" />
        <span className="ml-2 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded bg-white px-2 py-0.5 text-[10px] tabular-nums text-[#181e25]/55">lakesidemindhealth.com</span>
      </div>
      {/* site nav */}
      <div className="flex items-center justify-between border-b border-[#181e25]/[0.06] px-5 py-2.5">
        <span className="text-[11px] font-semibold tracking-tight text-[#181e25]">Lakeside Mind Health</span>
        <div className="hidden items-center gap-3 text-[9px] text-[#181e25]/55 sm:flex">
          <span>About</span><span>Services</span><span>Insurance</span><span>FAQ</span>
          <span className="rounded-full bg-[#074469] px-2 py-0.5 text-[9px] font-medium text-white">Book</span>
        </div>
      </div>
      {/* hero */}
      <div className="bg-gradient-to-br from-[#f6f3ee] via-white to-white px-5 pb-5 pt-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#0a5a8a] to-[#074469] text-[9px] font-bold text-white">MC</span>
          <div className="leading-tight">
            <p className="text-[10px] font-semibold text-[#181e25]">Maya Chen, PMHNP-BC</p>
            <p className="text-[8px] text-[#181e25]/50">Accepting new patients</p>
          </div>
        </div>
        <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#074469]">Psychiatric care · Bourne, MA</p>
        <p className="mt-2 font-display text-[19px] font-bold leading-[1.15] tracking-tight text-[#181e25]">
          Thoughtful psychiatric care, in person or by video.
        </p>
        <p className="mt-2 max-w-[34ch] text-[10px] leading-relaxed text-[#181e25]/65">
          Maya Chen, PMHNP-BC. Medication management and evaluations for adults, with appointments that start on time.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-md bg-[#074469] px-2.5 py-1.5 text-[10px] font-medium text-white">Book a consultation</span>
          <span className="rounded-md border border-[#181e25]/15 px-2.5 py-1.5 text-[10px] font-medium text-[#181e25]/80">Call the office</span>
        </div>
        {/* trust strip */}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#181e25]/[0.06] pt-3 text-[9px] text-[#181e25]/60">
          <span className="inline-flex items-center gap-1"><Check className="h-2.5 w-2.5 text-[#074469]" /> Licensed in Massachusetts</span>
          <span className="inline-flex items-center gap-1"><Check className="h-2.5 w-2.5 text-[#074469]" /> Accepts Aetna &amp; BCBS</span>
          <span className="inline-flex items-center gap-1"><Check className="h-2.5 w-2.5 text-[#074469]" /> Telehealth available</span>
        </div>
      </div>
      {/* services */}
      <div className="grid grid-cols-3 divide-x divide-[#181e25]/[0.06] border-t border-[#181e25]/[0.06]">
        {['Medication management', 'ADHD evaluation', 'Anxiety & depression'].map((s) => (
          <div key={s} className="px-3 py-2.5 text-[9px] font-medium leading-snug text-[#181e25]/75">{s}</div>
        ))}
      </div>
    </div>
  );
}

/**
 * CSS-only illustration of a drafted referral introduction to a nearby clinician.
 * Fictional clinicians, no invented metrics.
 */
export function ReferralIntroMock() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-[0_30px_60px_-30px_rgba(7,68,105,0.35)]">
      {/* header */}
      <div className="flex items-center justify-between border-b border-[#181e25]/[0.06] bg-[#f6f7f8] px-4 py-2.5">
        <span className="text-[10px] font-semibold tracking-tight text-[#181e25]">Referral partners near you</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#074469]/10 px-2 py-0.5 text-[9px] font-medium text-[#074469]"><MapPin className="h-2.5 w-2.5" /> Within 5 miles</span>
      </div>
      {/* nearby list */}
      <div className="divide-y divide-[#181e25]/[0.06] border-b border-[#181e25]/[0.06]">
        {[
          { n: 'Harbor Family Therapy', t: 'Therapy practice', active: true },
          { n: 'Dr. Alan Reyes, MD', t: 'Primary care' },
        ].map((c) => (
          <div key={c.n} className={`flex items-center justify-between px-4 py-2 ${c.active ? 'bg-[#074469]/[0.04]' : ''}`}>
            <div>
              <p className="text-[10px] font-semibold text-[#181e25]">{c.n}</p>
              <p className="text-[9px] text-[#181e25]/55">{c.t}</p>
            </div>
            {c.active
              ? <span className="rounded-full bg-[#074469] px-2 py-0.5 text-[9px] font-medium text-white">Selected</span>
              : <span className="rounded-full border border-[#181e25]/15 px-2 py-0.5 text-[9px] font-medium text-[#181e25]/60">View</span>}
          </div>
        ))}
      </div>
      {/* drafted intro */}
      <div className="px-4 py-3.5">
        <p className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#074469]"><Sparkles className="h-2.5 w-2.5" /> Drafted for you</p>
        <div className="mt-2 rounded-lg border border-[#181e25]/10 bg-[#fcfcfc] p-3">
          <p className="text-[10px] leading-relaxed text-[#181e25]/80">
            Hi Harbor Family Therapy — I&rsquo;m Maya Chen, a psychiatric NP just up the road in Bourne. I take Aetna and BCBS and have openings for medication management. If you ever have a client who needs psychiatric care, I&rsquo;d be glad to help.
          </p>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-[#181e25]/15 px-2.5 py-1.5 text-[10px] font-medium text-[#181e25]/80">Edit</span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#074469] px-2.5 py-1.5 text-[10px] font-medium text-white"><Send className="h-2.5 w-2.5" /> Send intro</span>
        </div>
      </div>
    </div>
  );
}

/**
 * CSS-only illustration of the one-small-task-a-day plan.
 * Fictional tasks, no invented metrics.
 */
export function DailyTaskMock() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-[0_30px_60px_-30px_rgba(7,68,105,0.35)]">
      {/* header */}
      <div className="flex items-center justify-between border-b border-[#181e25]/[0.06] bg-[#f6f7f8] px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-tight text-[#181e25]"><Sun className="h-3 w-3 text-[#074469]" /> Today</span>
        <span className="text-[9px] font-medium text-[#181e25]/55">Takes about 10 minutes</span>
      </div>
      {/* today's one task */}
      <div className="px-4 py-3.5">
        <div className="rounded-lg border border-[#074469]/20 bg-[#074469]/[0.04] p-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-[#074469]/40" />
            <div>
              <p className="text-[11px] font-semibold text-[#181e25]">Follow up with Harbor Family Therapy</p>
              <p className="mt-1 text-[10px] leading-relaxed text-[#181e25]/65">They opened your intro two days ago. Send a friendly one-line nudge &mdash; we&rsquo;ve written it.</p>
            </div>
          </div>
        </div>
        {/* done items */}
        <div className="mt-3 space-y-2">
          {['Published your practice website', 'Asked a patient for a review'].map((t) => (
            <div key={t} className="flex items-center gap-2.5 opacity-60">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-[#074469]"><Check className="h-2.5 w-2.5 text-white" /></span>
              <p className="text-[10px] text-[#181e25]/70 line-through">{t}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 border-t border-[#181e25]/[0.06] pt-2.5 text-[9px] text-[#181e25]/50">That&rsquo;s all for today. Come back tomorrow for the next step.</p>
      </div>
    </div>
  );
}
