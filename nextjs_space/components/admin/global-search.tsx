'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2, Crown, Shield, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface Hit {
  id: string;
  name: string;
  email: string;
  role: string;
  plan: string;
  practiceName: string | null;
  health?: { total: number; lifecycle: string };
}

// Only the four live admin pages (plus their tabs). Parked pages are not
// searchable on purpose — they are reachable by URL only.
const PAGES = [
  { label: 'Listings Ops', href: '/admin/listings', keywords: 'directory submission queue sla' },
  { label: 'People · Activation', href: '/admin/people?tab=activation', keywords: 'funnel signup onboarding activation' },
  { label: 'People · Health', href: '/admin/people?tab=health', keywords: 'users practices accounts churn health' },
  { label: 'People · Engagement', href: '/admin/people?tab=engagement', keywords: 'analytics usage engagement events' },
  { label: 'Money', href: '/admin/orders', keywords: 'orders credits cards postcards ledger leads' },
  { label: 'SiteBot', href: '/admin/sitebot', keywords: 'sitebot dashboard bot chat posts tasks clients listings skills digest' },
  { label: 'Settings · Configuration', href: '/admin/config', keywords: 'settings config sla reps checklist focus' },
  { label: 'Settings · Triggers', href: '/admin/config?tab=triggers', keywords: 'rules automation triggers' },
  { label: 'Settings · Audit log', href: '/admin/config?tab=audit', keywords: 'audit log history who changed' },
];

/**
 * Global admin search: practices (name / email / practice) + admin pages.
 * Opens from the sidebar button or Ctrl/⌘+K.
 */
export function AdminGlobalSearch({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const search = useCallback(async (term: string) => {
    if (term.trim().length < 2) { setHits([]); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users?search=${encodeURIComponent(term.trim())}&limit=8&sort=active`);
      const data = await res.json();
      setHits(Array.isArray(data.users) ? data.users : []);
    } catch { setHits([]); } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => { void search(q); }, 220);
    return () => clearTimeout(t);
  }, [q, open, search]);

  const term = q.trim().toLowerCase();
  const pages = term ? PAGES.filter((p) => p.label.toLowerCase().includes(term) || p.keywords.includes(term)).slice(0, 4) : [];
  const items: { key: string; href: string; render: React.ReactNode }[] = [
    ...hits.map((h) => ({
      key: `u-${h.id}`,
      href: `/admin/users/${h.id}`,
      render: (
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-xs font-semibold text-[#23864f]">{(h.name || h.email || '?').slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate text-sm font-medium text-[#181e25]">
              {h.name || h.email}
              {h.plan === 'pro' && <Crown className="h-3 w-3 text-amber-500" />}
              {h.role === 'admin' && <Shield className="h-3 w-3 text-[#23864f]" />}
            </div>
            <div className="truncate text-xs text-[#181e25]/55">{h.email}{h.practiceName ? ` · ${h.practiceName}` : ''}</div>
          </div>
          {h.health && <span className="text-xs font-semibold text-[#181e25]/60">{h.health.total}</span>}
        </div>
      ),
    })),
    ...pages.map((p) => ({
      key: `p-${p.href}`,
      href: p.href,
      render: (
        <div className="flex items-center gap-3 text-sm text-[#181e25]"><ArrowRight className="h-4 w-4 text-[#23864f]" /> Go to <span className="font-medium">{p.label}</span></div>
      ),
    })),
  ];

  const go = (href: string) => { setOpen(false); setQ(''); setHits([]); router.push(href); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(items.length - 1, 0))); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active].href); }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-coach="admin-search"
        title="Search practices and pages (Ctrl/⌘+K)"
        className={`flex w-full items-center gap-3 rounded-lg border border-[#23864f]/15 bg-white/70 text-sm text-muted-foreground transition-colors hover:border-[#23864f]/30 hover:text-foreground ${collapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-2'}`}
      >
        <Search className="h-5 w-5 flex-shrink-0" />
        {!collapsed && (
          <span className="flex flex-1 items-center justify-between">
            <span>Search</span>
            <kbd className="rounded border border-[#14362a]/15 bg-white px-1.5 py-0.5 text-xs text-muted-foreground">⌘K</kbd>
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQ(''); setHits([]); setActive(0); } }}>
        <DialogContent className="top-[12%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg" onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}>
          <DialogTitle className="sr-only">Search the Admin Hub</DialogTitle>
          <div className="flex items-center gap-2 border-b border-[#181e25]/10 px-4">
            {loading ? <Loader2 className="h-4 w-4 animate-spin text-[#23864f]" /> : <Search className="h-4 w-4 text-[#181e25]/40" />}
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0); }}
              onKeyDown={onKeyDown}
              placeholder="Search a practice by name, email or practice name — or jump to a page"
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-[#181e25]/40"
            />
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {term.length < 2 && (
              <p className="px-3 py-6 text-center text-xs text-[#181e25]/50">Type at least 2 characters. Results open the practice's User Health profile.</p>
            )}
            {term.length >= 2 && !loading && items.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-[#181e25]/50">No practice or page matches “{q.trim()}”.</p>
            )}
            {items.map((it, i) => (
              <button
                key={it.key}
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(it.href)}
                className={`block w-full rounded-lg px-3 py-2 text-left transition-colors ${i === active ? 'bg-[#23864f]/10' : 'hover:bg-[#f6f3ee]'}`}
              >
                {it.render}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
