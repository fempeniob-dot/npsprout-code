'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, Check, Copy, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';

type DnsRecord = { type: 'CNAME' | 'TXT'; host: string; value: string; note: string };
type DomainCheck = { txt: boolean; cname: boolean; foundCname: string | null; foundTxt: string[]; checkedAt: string } | null;
type DomainState = {
  plan: string;
  eligible: boolean;
  domain: string | null;
  status: string | null; // 'requested' | 'verified' | 'connected' | null
  requestedAt: string | null;
  checkedAt: string | null;
  verifiedAt: string | null;
  check: DomainCheck;
  records: DnsRecord[];
};

const DOMAIN_RE = /^(?=.{4,253}$)(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;

function cleanDomain(raw: string) {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
}

function CopyGlyph({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          toast.error('Could not copy');
        }
      }}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-mist hover:text-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {done ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function Dot({ tone }: { tone: 'live' | 'wait' | 'idle' }) {
  const cls = tone === 'live' ? 'bg-primary' : tone === 'wait' ? 'bg-clay' : 'bg-line';
  return <span aria-hidden className={`inline-block h-1.5 w-1.5 rounded-full ${cls}`} />;
}

/** Thin three-step line: requested → records → live. */
function Steps({ current }: { current: 0 | 1 | 2 }) {
  const labels = ['Records', 'Verified', 'Live'];
  return (
    <ol className="flex items-center gap-0" aria-label="Connection progress">
      {labels.map((l, i) => {
        const reached = i <= current;
        return (
          <li key={l} className="flex items-center">
            <span className={`flex items-center gap-2 text-[12px] ${reached ? 'text-forest' : 'text-ink-muted/70'}`}>
              <span className={`h-2 w-2 rounded-full ${i < current ? 'bg-primary' : i === current ? 'bg-clay' : 'border border-line bg-white'}`} />
              {l}
            </span>
            {i < labels.length - 1 && <span className={`mx-3 h-px w-8 sm:w-14 ${i < current ? 'bg-primary/60' : 'bg-line'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

type DomainPanelProps = {
  plan?: 'free' | 'starter' | 'pro';
  slug: string;
  domainStartSite?: { sharedUrl: string | null; published: boolean; hasLegacyDomain: boolean };
  onBack?: () => void;
  published: boolean;
};

/** Existing connections stay on the legacy controls; the rollout gate is server-owned. */
export function CustomDomainPanel(props: DomainPanelProps) {
  if (props.domainStartSite && !props.domainStartSite.hasLegacyDomain) {
    return <DomainStartPanel site={props.domainStartSite} onBack={props.onBack} />;
  }
  return <LegacyDomainPanel {...props} />;
}

export function DomainStartPanel({ site, onBack, onManualConnect }: {
  site: NonNullable<DomainPanelProps['domainStartSite']>;
  onBack?: () => void;
  onManualConnect?: () => void;
}) {
  const [choice, setChoice] = useState<'buy' | 'connect' | null>(null);
  const displayAddress = site.sharedUrl?.replace(/^https:\/\//, '');
  const backClass = 'text-sm text-ink-muted underline-offset-4 hover:text-forest hover:underline';
  return (
    <section className="mx-auto w-full max-w-[760px] py-2 sm:py-6" data-testid="domain-start">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-ink-muted">
        {onBack ? <button type="button" className={backClass} onClick={onBack}>My Website</button> : <Link className={backClass} href="/my-website">My Website</Link>}
        <span aria-hidden="true">/</span><span aria-current="page">Domain</span>
      </nav>
      <header className="flex flex-col justify-between gap-5 sm:flex-row">
        <div>
          <h2 className="font-display text-[26px] font-medium leading-tight tracking-[-0.02em] text-forest">Domain</h2>
          <p className="mt-1.5 text-[15px] text-ink-muted">Where your website lives.</p>
        </div>
        <div className="min-w-0 sm:max-w-[55%] sm:text-right">
          <p className="text-xs text-ink-muted">Your website address</p>
          <p className="mt-1 break-all text-sm text-forest">{site.published && displayAddress ? displayAddress : 'Not published yet'}</p>
        </div>
      </header>
      <div className="mt-7 flex items-center gap-3 rounded-[20px] border border-line bg-white p-5 shadow-soft">
        <Dot tone={site.published ? 'live' : 'idle'} />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">Your free shared address</p>
          {site.sharedUrl ? <>
            {site.published ? <a href={site.sharedUrl} target="_blank" rel="noreferrer" className="mt-1 block break-all font-mono text-sm text-forest hover:underline">{displayAddress}</a> : <p className="mt-1 break-all font-mono text-sm text-forest">{displayAddress}</p>}
            <p className="mt-1 text-xs text-ink-muted">{site.published ? 'Live' : 'Saved address · not published'}</p>
          </> : <p className="mt-1 text-sm text-ink-muted">Save your website draft to create your shared address.</p>}
        </div>
        {site.sharedUrl && <CopyGlyph value={site.sharedUrl} label="Copy shared website address" />}
      </div>
      <p className="mt-6 text-sm text-ink-muted">Buying a domain and automatic connection are coming soon.</p>
      <div className="mt-9 space-y-8">
        <div>
          <h3 className="font-display text-xl font-medium text-forest">Find a domain for your practice</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Give your practice an address of its own. You’ll review availability, pricing and renewal terms in the registrar’s checkout when purchasing is enabled.</p>
          <button type="button" className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-brand-700" onClick={() => setChoice('buy')} aria-expanded={choice === 'buy'} aria-controls="domain-next-step">Buy a domain</button>
        </div>
        <div className="border-t border-line pt-6">
          <h3 className="font-display text-lg font-medium text-forest">Already have a domain?</h3>
          <p className="mt-2 text-sm text-ink-muted">Keep your domain and registrar, and connect it to your practice website.</p>
          <button type="button" className="mt-4 rounded-full border border-forest px-5 py-2 text-sm font-medium text-forest hover:bg-mist" onClick={() => setChoice('connect')} aria-expanded={choice === 'connect'} aria-controls="domain-next-step">Connect a domain</button>
        </div>
      </div>
      <div id="domain-next-step" aria-live="polite">
        {choice && <div className="mt-6 rounded-[20px] bg-mist p-5 text-sm text-forest" data-testid="domain-availability-notice">
          <h3 className="font-medium">{choice === 'buy' ? 'Domain purchasing is not enabled yet' : 'Automatic domain connection is not enabled yet'}</h3>
          <p className="mt-2 leading-relaxed">{choice === 'buy' ? 'Checkout will be available here once setup is complete. Nothing has been purchased or charged.' : 'Connection instructions will be available here once setup is complete. No changes have been made to your domain.'}</p>
          {choice === 'connect' && onManualConnect && <button type="button" className="mt-3 mr-5 underline underline-offset-4" onClick={onManualConnect}>Use existing manual setup</button>}
          <button type="button" className="mt-3 underline underline-offset-4" onClick={() => setChoice(null)}>Back to domain options</button>
        </div>}
      </div>
      <p className="mt-8 text-xs leading-relaxed text-ink-muted">Your shared address keeps working while you set up a custom domain. Buying a domain does not publish unpublished website content.</p>
      <p className="mt-3 text-xs leading-relaxed text-ink-muted">Your domain is registered in your name and stays yours. Your registrar handles billing and renewal; NP Sprout handles your website.</p>
    </section>
  );
}

function LegacyDomainPanel({ slug, published, onBack }: DomainPanelProps) {
  const [manualSetup, setManualSetup] = useState(false);
  const [state, setState] = useState<DomainState | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const sharedPath = `/practice/${slug || 'your-practice'}`;
  const sharedHost = useMemo(() => (typeof window !== 'undefined' ? window.location.host : 'npsprout.com'), []);
  const sharedUrl = `${sharedHost}${sharedPath}`;

  useEffect(() => {
    fetch('/api/website-settings/custom-domain', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DomainState | null) => { if (d) setState(d); })
      .catch((e) => console.error('[custom-domain-panel]', e))
      .finally(() => setLoading(false));
  }, []);

  const domain = state?.domain || null;
  const status = state?.status || null;
  const connected = !!domain && status === 'connected';
  const verified = !!domain && status === 'verified';
  const pending = !!domain && status === 'requested';
  const [checking, setChecking] = useState(false);
  const [removing, setRemoving] = useState(false);

  const checkNow = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/website-settings/custom-domain', { method: 'PATCH' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not check');
      setState(data);
      if (data.status === 'verified') toast.success('Records found. We\u2019ll switch your domain on shortly.');
      else if (data.status === 'requested') toast.message('Not there yet. DNS changes can take up to an hour.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not check');
    } finally {
      setChecking(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      const res = await fetch('/api/website-settings/custom-domain', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove');
      setState(data);
      setEditing(false);
      setInput('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not remove');
    } finally {
      setRemoving(false);
    }
  };
  const showForm = !domain || editing;
  const cleaned = cleanDomain(input);
  const valid = DOMAIN_RE.test(cleaned);

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const res = await fetch('/api/website-settings/custom-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save');
      setState(data);
      setEditing(false);
      setInput('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  // The informational UI is available without widening purchase/connection rollout gates.
  // Fetch the existing owner-scoped state first so established connections keep their controls.
  if (!loading && state && !domain && !manualSetup) {
    return <DomainStartPanel
      site={{ sharedUrl: slug ? `https://npsprout.com/practice/${encodeURIComponent(slug)}` : null, published, hasLegacyDomain: false }}
      onBack={onBack}
      onManualConnect={() => setManualSetup(true)}
    />;
  }

  return (
    <section className="mx-auto w-full max-w-[640px] py-2 sm:py-6">
      {manualSetup && <button type="button" className="mb-6 text-sm text-ink-muted underline-offset-4 hover:text-forest hover:underline" onClick={() => setManualSetup(false)}>Back to domain options</button>}
      <header>
        <h2 className="font-display text-[26px] font-medium leading-tight tracking-[-0.02em] text-forest">Domain</h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-muted">Where your website lives.</p>
      </header>

      {/* Addresses */}
      <ul className="mt-8 divide-y divide-line border-y border-line">
        <li className="flex items-center gap-3 py-4">
          <Dot tone={published ? 'live' : 'idle'} />
          <a href={`https://${sharedUrl}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-forest hover:underline underline-offset-4" title={sharedUrl}>
            {sharedUrl}
          </a>
          <span className="hidden text-[12px] text-ink-muted sm:inline">{published ? 'Live' : 'Not published'}</span>
          <CopyGlyph value={`https://${sharedUrl}`} label="Copy website link" />
        </li>
        {domain && !editing && (
          <li className="flex items-center gap-3 py-4">
            <Dot tone={connected ? 'live' : 'wait'} />
            <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-forest" title={domain}>{domain}</span>
            <span className="text-[12px] text-ink-muted">{connected ? 'Live' : verified ? 'Verified' : 'Waiting for records'}</span>
            <CopyGlyph value={`https://${domain}`} label="Copy domain" />
          </li>
        )}
      </ul>

      {loading ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading</p>
      ) : showForm ? (
        <form
          className="mt-8"
          onSubmit={(e) => { e.preventDefault(); submit(); }}
        >
          <label htmlFor="custom-domain-input" className="block text-[12px] uppercase tracking-[0.12em] text-ink-muted">
            {domain ? 'New domain' : 'Your own domain'}
          </label>
          <div className="mt-2 flex items-center gap-2 border-b border-forest/80 pb-2 focus-within:border-primary">
            <input
              id="custom-domain-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="yourpractice.com"
              autoComplete="off"
              spellCheck={false}
              inputMode="url"
              className="min-w-0 flex-1 bg-transparent font-mono text-[17px] text-forest placeholder:text-ink-muted/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!valid || saving}
              className="rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? 'Saving' : 'Connect'}
            </button>
            {editing && (
              <button type="button" onClick={() => { setEditing(false); setInput(''); }} className="text-[13px] text-ink-muted hover:text-forest">
                Cancel
              </button>
            )}
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            {input && !valid
              ? 'Just the domain — no https:// or slashes.'
              : 'You keep your registrar. Add two records there, and it goes live.'}
          </p>
        </form>
      ) : pending || verified ? (
        <div className="mt-8 space-y-6">
          <Steps current={verified ? 1 : 0} />
          {verified ? (
            <p className="text-[14px] leading-relaxed text-ink">
              Both records are in place. We&apos;re switching <span className="font-medium text-forest">{domain}</span> on now; this usually completes within a business day and your shared address keeps working meanwhile.
            </p>
          ) : (
            <p className="text-[14px] leading-relaxed text-ink">
              Add these two records where you manage <span className="font-medium text-forest">{domain}</span> (GoDaddy, Namecheap, Squarespace, Google Domains). We check every hour.
            </p>
          )}
          <ul className="divide-y divide-line border-y border-line">
            {(state?.records || []).map((r) => {
              const ok = r.type === 'CNAME' ? !!state?.check?.cname : !!state?.check?.txt;
              return (
                <li key={r.type} className="grid grid-cols-[auto_1fr_auto] items-start gap-x-3 gap-y-1 py-4 sm:grid-cols-[56px_1fr_auto]">
                  <span className="pt-0.5 font-mono text-[11px] uppercase tracking-wide text-ink-muted">{r.type}</span>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-10 shrink-0 text-[11px] text-ink-muted">Host</span>
                      <span className="min-w-0 truncate font-mono text-[13px] text-forest" title={r.host}>{r.host}</span>
                      <CopyGlyph value={r.host} label={`Copy ${r.type} host`} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-10 shrink-0 text-[11px] text-ink-muted">Value</span>
                      <span className="min-w-0 truncate font-mono text-[13px] text-forest" title={r.value}>{r.value}</span>
                      <CopyGlyph value={r.value} label={`Copy ${r.type} value`} />
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 pt-0.5 text-[12px] text-ink-muted">
                    <Dot tone={ok ? 'live' : state?.checkedAt ? 'wait' : 'idle'} />
                    {ok ? 'Found' : state?.checkedAt ? 'Not yet' : ''}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={checkNow}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-full border border-forest/80 px-4 py-1.5 text-[13px] font-medium text-forest transition-colors hover:bg-forest hover:text-white disabled:opacity-50"
            >
              {checking && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Check now
            </button>
            {state?.checkedAt && (
              <span className="text-[12px] text-ink-muted">Last checked {new Date(state.checkedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
            )}
            <button type="button" onClick={() => { setEditing(true); setInput(domain || ''); }} className="text-[13px] text-ink-muted underline-offset-4 hover:text-forest hover:underline">
              Use a different domain
            </button>
            <button type="button" onClick={remove} disabled={removing} className="text-[13px] text-ink-muted underline-offset-4 hover:text-forest hover:underline disabled:opacity-50">
              Remove
            </button>
          </div>
          <p className="text-[12.5px] leading-relaxed text-ink-muted">
            Visitors who type {domain} without www: set a forward from {domain} to www.{domain} at your registrar.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <Steps current={2} />
          <Link
            href="/referrals/outreach?mail=email&section=settings"
            className="group flex items-center justify-between gap-4 rounded-[14px] border border-line bg-white px-4 py-3.5 transition-colors hover:border-forest/30"
          >
            <span className="min-w-0">
              <span className="block text-[14px] font-medium text-forest">Email on this domain</span>
              <span className="mt-0.5 block truncate font-mono text-[12.5px] text-ink-muted">hello@{domain}</span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-forest" />
          </Link>
          <button type="button" onClick={() => { setEditing(true); setInput(domain || ''); }} className="text-[13px] text-ink-muted underline-offset-4 hover:text-forest hover:underline">
            Change domain
          </button>
        </div>
      )}
    </section>
  );
}

export default CustomDomainPanel;
