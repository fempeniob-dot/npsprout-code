'use client';

/**
 * "Your live link" row shown right after a member publishes their website:
 * the public address as readable text plus Copy, Share (native share sheet on
 * phones, copy fallback elsewhere) and Open. Used by the setup-ladder unlock
 * celebration, the first-publish ShareMoment, and the publish toast action.
 */

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import { toast } from 'sonner';

interface SiteLinkSource {
  slug?: string | null;
  customDomain?: string | null;
  customDomainStatus?: string | null;
}

/** Public URL of a member's site: the connected custom domain, else /practice/<slug>. */
export function liveSiteUrl(origin: string, s: SiteLinkSource | null | undefined): string {
  if (!s) return '';
  if (s.customDomain && s.customDomainStatus === 'connected') return `https://${s.customDomain}`;
  return s.slug ? `${origin}/practice/${s.slug}` : '';
}

/** Custom domain that was requested but is not connected yet (shown as a note). */
export function pendingDomain(s: SiteLinkSource | null | undefined): string | null {
  return s?.customDomain && s.customDomainStatus === 'requested' ? s.customDomain : null;
}

/** Copy text, falling back to a hidden textarea where the Clipboard API is blocked (e.g. iframes). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function trackShare(type: string, platform: string, url: string) {
  void fetch('/api/share-events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, platform, metadata: { url } }),
  }).catch(() => {});
}

/** Loads the signed-in member's live site link (used where the page has no settings in state). */
export function useLiveSiteLink(enabled: boolean) {
  const [state, setState] = useState<{ done: boolean; url: string; pending: string | null }>({ done: false, url: '', pending: null });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState({ done: false, url: '', pending: null });
    fetch('/api/website-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (cancelled) return;
        setState({ done: true, url: liveSiteUrl(window.location.origin, s), pending: pendingDomain(s) });
      })
      .catch((err) => {
        console.error('Could not load the live site link', err);
        if (!cancelled) setState({ done: true, url: '', pending: null });
      });
    return () => { cancelled = true; };
  }, [enabled]);
  return { loading: enabled && !state.done, url: state.url, pending: state.pending };
}

export function SiteLinkShare({
  url,
  pending,
  loading,
  shareType = 'site_launch',
  label = 'Your website address',
  className = '',
}: {
  url: string;
  pending?: string | null;
  loading?: boolean;
  shareType?: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (loading) {
    return (
      <div className={className} data-testid="site-link-share-loading">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-11 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (!url) return null;

  const display = url.replace(/^https?:\/\//, '');

  const copy = async (silent = false) => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
      if (!silent) toast.success('Link copied');
    } else {
      inputRef.current?.select();
      toast.message('Press Ctrl+C (or ⌘C) to copy the highlighted link.');
    }
    return ok;
  };

  const share = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'My practice website', text: 'Take a look at my practice website:', url });
        trackShare(shareType, 'native_share', url);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    if (await copy(true)) {
      toast.success('Link copied — paste it anywhere to share it.');
      trackShare(shareType, 'clipboard', url);
    }
  };

  return (
    <div className={className} data-testid="site-link-share">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-[#23864f]/20 bg-[#23864f]/[0.04] p-1.5">
        <input
          ref={inputRef}
          readOnly
          value={display}
          title={url}
          aria-label={label}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 truncate bg-transparent px-2 text-sm font-medium text-[#14362a] outline-none"
          data-testid="site-link-url"
        />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open your website in a new tab"
          title="Open"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#23864f] transition hover:bg-[#23864f]/10"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={() => { void copy().then((ok) => { if (ok) trackShare(shareType, 'clipboard', url); }); }}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#23864f]/25 bg-white px-3 text-sm font-semibold text-[#23864f] transition hover:bg-[#23864f]/5"
          data-testid="site-link-copy"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          aria-label="Share your website link"
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-[#23864f] px-3 text-sm font-semibold text-white transition hover:bg-[#1c6d41]"
          data-testid="site-link-share-btn"
        >
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Share</span>
        </button>
      </div>
      {pending && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Your custom domain <span className="font-medium text-[#14362a]">{pending}</span> is still being connected. This link works now.
        </p>
      )}
    </div>
  );
}
