'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Loader2, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { WrapEmail } from '@/components/wrap-email';

/**
 * Mailbox — the address introductions come from and where replies land.
 * Two choices: the NP Sprout address every member has, or an address on the
 * member's own (website) domain.
 *
 * Phase 1 (this file): the full flow is designed and interactive; the chosen
 * address is kept in the browser and the record check is a live DNS lookup.
 * Phase 2 wires registration, provisioning and sending to the chosen address.
 */

type Choice = 'sprout' | 'own';
type DomainInfo = { domain: string | null; status: string | null };
type DnsResult = { checkedAt: string; records: { mxa: boolean; mxb: boolean; spf: boolean } };

const LS_KEY = 'np_mailbox_setup_v1';
const MX = ['mxa.mailgun.org', 'mxb.mailgun.org'];
const SPF = 'v=spf1 include:mailgun.org ~all';
const LOCAL_RE = /^[a-z0-9](?:[a-z0-9._-]{0,30}[a-z0-9])?$/;

function CopyGlyph({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1600); }
        catch { toast.error('Could not copy'); }
      }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-mist hover:text-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {done ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`mt-[3px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${on ? 'border-forest' : 'border-line'}`}>
      <span className={`h-2 w-2 rounded-full transition-transform ${on ? 'scale-100 bg-forest' : 'scale-0'}`} />
    </span>
  );
}

function RecordRow({ type, host, value, ok, pending }: { type: string; host: string; value: string; ok?: boolean | null; pending?: boolean }) {
  return (
    <li className="grid grid-cols-[44px_1fr_32px] items-center gap-x-3 py-3 sm:grid-cols-[44px_120px_1fr_32px]">
      <span className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">{type}</span>
      <span className="hidden truncate font-mono text-[12.5px] text-ink sm:block">{host}</span>
      <span className="flex min-w-0 items-center gap-2">
        <span className={`truncate font-mono text-[12.5px] ${pending ? 'text-ink-muted/70' : 'text-forest'}`}>{value}</span>
        {ok === true && <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-label="Found" />}
      </span>
      {pending ? <span /> : <CopyGlyph value={value} label={`Copy ${type} value`} />}
    </li>
  );
}

export function MailboxPanel({
  sproutAddress,
  live,
  copiesTo,
  forwardCopy,
  forwardSaving,
  onToggleForward,
}: {
  sproutAddress: string;
  live: boolean;
  copiesTo: string;
  forwardCopy: boolean;
  forwardSaving: boolean;
  onToggleForward: (v: boolean) => void;
}) {
  const [site, setSite] = useState<DomainInfo | null>(null);
  const [choice, setChoice] = useState<Choice>('sprout');
  const [local, setLocal] = useState('hello');
  const [subdomain, setSubdomain] = useState(false);
  const [step, setStep] = useState<'address' | 'records'>('address');
  const [checking, setChecking] = useState(false);
  const [dns, setDns] = useState<DnsResult | null>(null);

  useEffect(() => {
    fetch('/api/website-settings/custom-domain', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setSite({ domain: d.domain ?? null, status: d.status ?? null }); })
      .catch((e) => console.error('[mailbox-panel]', e));
    try {
      const raw = window.localStorage.getItem(LS_KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<{ choice: Choice; local: string; subdomain: boolean; step: 'address' | 'records' }>;
        if (s.choice === 'own' || s.choice === 'sprout') setChoice(s.choice);
        if (typeof s.local === 'string' && LOCAL_RE.test(s.local)) setLocal(s.local);
        if (typeof s.subdomain === 'boolean') setSubdomain(s.subdomain);
        if (s.step === 'records') setStep('records');
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(LS_KEY, JSON.stringify({ choice, local, subdomain, step })); } catch { /* ignore */ }
  }, [choice, local, subdomain, step]);

  const siteDomain = site?.domain || null;
  const mailDomain = useMemo(() => (siteDomain ? (subdomain ? `mail.${siteDomain}` : siteDomain) : null), [siteDomain, subdomain]);
  const ownAddress = mailDomain ? `${local || 'hello'}@${mailDomain}` : null;
  const localOk = LOCAL_RE.test(local);
  const allFound = !!dns && dns.records.mxa && dns.records.mxb && dns.records.spf;

  const check = async () => {
    if (!mailDomain) return;
    setChecking(true);
    try {
      const r = await fetch(`/api/outreach/mailbox/dns-check?domain=${encodeURIComponent(mailDomain)}`, { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw new Error(d?.error || 'Could not check');
      setDns(d);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not check');
    } finally { setChecking(false); }
  };

  const checkedLabel = dns
    ? new Date(dns.checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <section className="rounded-[20px] border border-line bg-white p-5 sm:p-7">
      <header>
        <h3 className="font-display text-[22px] font-medium leading-tight tracking-[-0.02em] text-forest">Mailbox</h3>
        <p className="mt-1 text-[14px] text-ink-muted">Where your emails come from, and where replies land.</p>
      </header>

      <div className="mt-6 divide-y divide-line border-y border-line">
        {/* NP Sprout address */}
        <button
          type="button"
          onClick={() => setChoice('sprout')}
          aria-pressed={choice === 'sprout'}
          className="flex w-full items-start gap-3 py-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <Radio on={choice === 'sprout'} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-forest">NP Sprout address</span>
              {choice === 'sprout' && <span className="text-[12px] text-ink-muted">Current</span>}
            </span>
            <span className="mt-1 block font-mono text-[13px] text-ink [overflow-wrap:anywhere]"><WrapEmail value={sproutAddress} /></span>
            <span className="mt-1 block text-[12.5px] leading-relaxed text-ink-muted">
              {live ? 'Replies land in your Inbox, matched to the right contact.' : `Replies go to ${copiesTo} until incoming mail is switched on.`}
            </span>
          </span>
        </button>

        {/* Own domain */}
        <div className="py-4">
          <button
            type="button"
            onClick={() => { if (siteDomain) setChoice('own'); }}
            aria-pressed={choice === 'own'}
            disabled={!siteDomain}
            className="flex w-full items-start gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-default"
          >
            <Radio on={choice === 'own'} />
            <span className="min-w-0 flex-1">
              <span className="text-[14px] font-medium text-forest">Your own domain</span>
              {siteDomain ? (
                <span className="mt-1 block font-mono text-[13px] text-ink [overflow-wrap:anywhere]">{ownAddress}</span>
              ) : (
                <span className="mt-1 block text-[12.5px] text-ink-muted">
                  Connect a domain to your website first.{' '}
                  <Link href="/my-website/settings" className="inline-flex items-center gap-0.5 text-forest underline-offset-4 hover:underline" onClick={(e) => e.stopPropagation()}>
                    Domain <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </span>
              )}
            </span>
          </button>

          {choice === 'own' && siteDomain && (
            <div className="ml-[30px] mt-5">
              {step === 'address' ? (
                <form onSubmit={(e) => { e.preventDefault(); if (localOk) setStep('records'); }}>
                  <div className="flex items-baseline gap-1 border-b border-forest/80 pb-2 focus-within:border-primary">
                    <input
                      value={local}
                      onChange={(e) => setLocal(e.target.value.toLowerCase())}
                      aria-label="Address name"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-[9ch] min-w-[4ch] bg-transparent font-mono text-[17px] text-forest focus:outline-none"
                      style={{ width: `${Math.max(4, local.length + 1)}ch` }}
                    />
                    <span className="font-mono text-[17px] text-ink-muted">@{mailDomain}</span>
                    <button
                      type="submit"
                      disabled={!localOk}
                      className="ml-auto rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
                    >
                      Continue
                    </button>
                  </div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink-muted">
                    {!localOk
                      ? 'Letters, numbers, dots or dashes.'
                      : subdomain
                        ? <>Mail on <span className="font-mono text-ink">mail.{siteDomain}</span> leaves your existing email untouched. <button type="button" className="text-forest underline-offset-4 hover:underline" onClick={() => setSubdomain(false)}>Use {siteDomain} itself</button></>
                        : <>Already get email at @{siteDomain}? <button type="button" className="text-forest underline-offset-4 hover:underline" onClick={() => setSubdomain(true)}>Keep it and use mail.{siteDomain}</button></>}
                  </p>
                </form>
              ) : (
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[12px] uppercase tracking-[0.12em] text-ink-muted">Add at your registrar</p>
                    <button type="button" onClick={() => setStep('address')} className="text-[12.5px] text-ink-muted underline-offset-4 hover:text-forest hover:underline">Edit address</button>
                  </div>
                  <ul className="mt-2 divide-y divide-line">
                    <RecordRow type="MX" host={subdomain ? 'mail' : '@'} value={`${MX[0]}  ·  10`} ok={dns?.records.mxa} />
                    <RecordRow type="MX" host={subdomain ? 'mail' : '@'} value={`${MX[1]}  ·  10`} ok={dns?.records.mxb} />
                    <RecordRow type="TXT" host={subdomain ? 'mail' : '@'} value={SPF} ok={dns?.records.spf} />
                    <RecordRow type="TXT" host={`k1._domainkey${subdomain ? '.mail' : ''}`} value="Signing key — arrives once the records above are found" pending />
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                      type="button"
                      onClick={check}
                      disabled={checking}
                      className="inline-flex items-center gap-2 rounded-full border border-forest px-4 py-1.5 text-[13px] font-medium text-forest transition-colors hover:bg-forest hover:text-white disabled:opacity-50"
                    >
                      {checking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Check records
                    </button>
                    <span className="text-[12.5px] text-ink-muted">
                      {dns
                        ? allFound
                          ? `All found at ${checkedLabel}. ${ownAddress} goes live once the signing key is in place.`
                          : `Checked ${checkedLabel} — not all there yet. Records can take up to an hour to show.`
                        : 'We also look every hour, so you can leave this page.'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Copies */}
      <div className="mt-5 flex items-center justify-between gap-4">
        <p className="text-[13px] text-ink">
          Also send replies to <span className="font-mono text-[12.5px] text-forest">{copiesTo}</span>
        </p>
        <Switch aria-label="Also send replies to your own email" checked={forwardCopy} disabled={forwardSaving} onCheckedChange={onToggleForward} />
      </div>
    </section>
  );
}
