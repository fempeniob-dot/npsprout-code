'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import {
  Users, Settings, ChevronLeft, ChevronRight, LogOut, ArrowLeft, Menu, X,
  ListChecks, CreditCard, Bell, BellOff, Radar, Map as MapIcon, MessageCircle, BookOpen,
  ThumbsUp, Target, TrendingUp, GraduationCap, PenSquare, CalendarCheck, Repeat, Tag, KeyRound, Sprout, Share2, Archive, Globe, Inbox, AtSign, Mail, Bot, ClipboardList, Star, ExternalLink
} from 'lucide-react';
import { AdminGlobalSearch } from '@/components/admin/global-search';
import { BackButton } from '@/components/back-button';
import { BrandMark } from '@/components/brand-logo';
import { GuideDrawer } from '@/components/coach-tour';
import { GlidePill } from '@/components/ui/glide-pill';

// Four entries, no group headers: the admin area is an operator console for
// two jobs (fulfil listings, watch activation), not an analytics suite.
//
// PARKED (route + code kept, nav entry removed — Sept 28, 2026). To restore a
// page, add its entry back here, e.g.
//   { href: '/admin/analytics', label: 'Engagement', icon: BarChart3 }
// Parked routes: /admin/analytics, /admin/funnel, /admin/growth-intelligence,
//   /admin/academy, /admin/playbook, /admin/knowledge-base,
//   /admin/triggers (now a tab on Settings), /admin/users (now People → Health).
// REMOVED (Oct 9, 2026): the admin Practice Toolkit (Practice Toolkit, Quick Actions, Directory Copy,
// Task Manager) — pages, components and APIs deleted; the PracticeTask table and its rows are kept.
// SiteBot (Dec 2026): the former Dashboard / Ops Bot / Tasks / Clients-tab / API Keys cluster and the
// external employee-app connector were replaced by a native SiteBot module at /admin/sitebot
// (components/admin/sitebot, APIs under /api/admin/sitebot). Its nav entry opens in a NEW TAB so
// it can run side by side with the hub and be driven by browser automation.
// Roadmap is admin-only (it shows internal plans), so it lives here instead of the member menu.
const adminNavItems: { href: string; label: string; icon: typeof Users }[] = [
  { href: '/admin/sitebot', label: 'SiteBot', icon: Bot },
  { href: '/admin/knowledge', label: 'Knowledge Base', icon: BookOpen },
  { href: '/admin/listings', label: 'Listings Ops', icon: ListChecks },
  { href: '/admin/people', label: 'People', icon: Users },
  { href: '/admin/daily-moves', label: 'Daily Moves', icon: CalendarCheck },
  { href: '/admin/gap-finder', label: 'Gap Finder', icon: Radar },
  { href: '/admin/lead-generation', label: 'Lead Generation', icon: Target },
  { href: '/admin/support', label: 'Support', icon: MessageCircle },
  { href: '/admin/orders', label: 'Money', icon: CreditCard },
  { href: '/admin/subscriptions', label: 'Subscriptions', icon: Repeat },
  { href: '/admin/billing/pricing', label: 'Plans & Pricing', icon: Tag },
  { href: '/admin/billing/stripe', label: 'Stripe', icon: KeyRound },
  { href: '/admin/email', label: 'Email Settings', icon: Mail },
  { href: '/admin/website-archives', label: 'Website Archives', icon: Archive },
  { href: '/admin/custom-domains', label: 'Custom Domains', icon: Globe },
  { href: '/admin/reviews', label: 'Reviews', icon: Star },
  { href: '/admin/implementation', label: 'Implementation', icon: ClipboardList },
  { href: '/admin/config', label: 'Settings', icon: Settings },
  { href: '/roadmap', label: 'Roadmap', icon: MapIcon },
];

// Future roadmaps (Oct 2026): tools taken out of the member sidebar so members focus on the
// three pillars. Existing tools open the member view; Content Studio opens its admin plan.
const futureRoadmapItems: { href: string; label: string; icon: typeof Users }[] = [
  { href: '/admin/npsprout', label: 'NPSprout', icon: Sprout },
  { href: '/admin/future-roadmaps/content-network', label: 'Content Network', icon: Share2 },
  { href: '/admin/future-roadmaps/content-studio', label: 'Content Studio', icon: PenSquare },
  { href: '/admin/future-roadmaps/brand-voice', label: 'Brand Voice Agent', icon: Bot },
  { href: '/reviews', label: 'Reviews', icon: ThumbsUp },
  { href: '/lead-attribution', label: 'Where Patients Come From', icon: Target },
  { href: '/market-intelligence', label: 'Market Intelligence', icon: TrendingUp },
  { href: '/learning', label: 'Growth Academy', icon: GraduationCap },
];

const PULSE_MS = 45_000;
const SEEN_KEY = 'admin_listings_pulse_seen';

type PulseFresh = { id: string; platform: string; at: string | null; practice: string };

/**
 * Live "new listing request" alerts for the Admin Hub. Polls a tiny endpoint,
 * badges the Listings Ops nav item with the waiting count, and raises a toast
 * (plus a desktop notification when the admin has allowed it) for requests
 * that arrived since this browser last looked.
 */
function useListingsPulse(pathname: string) {
  const router = useRouter();
  const [waiting, setWaiting] = useState<number | null>(null);
  const [desktop, setDesktop] = useState<'unsupported' | 'default' | 'granted' | 'denied'>('unsupported');
  const seenRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const permTimer = window.setTimeout(() => {
      setDesktop('Notification' in window ? (Notification.permission as 'default' | 'granted' | 'denied') : 'unsupported');
    }, 0);
    try { seenRef.current = localStorage.getItem(SEEN_KEY); } catch { seenRef.current = null; }
    if (!seenRef.current) {
      // First visit: start the clock now so old requests do not flood the screen.
      seenRef.current = new Date().toISOString();
      try { localStorage.setItem(SEEN_KEY, seenRef.current); } catch {}
    }

    let cancelled = false;
    const tick = async () => {
      try {
        const since = seenRef.current ? `?since=${encodeURIComponent(seenRef.current)}` : '';
        const res = await fetch(`/api/admin/listings/pulse${since}`, { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data: { waiting: number; now: string; fresh: PulseFresh[] } = await res.json();
        setWaiting(data.waiting);
        if (data.fresh.length > 0) {
          const first = data.fresh[0];
          const more = data.fresh.length - 1;
          const title = more > 0 ? `${data.fresh.length} new listing requests` : `New listing request: ${first.platform}`;
          const body = more > 0 ? `${first.practice} and ${more} more` : first.practice;
          toast(title, {
            description: body,
            action: { label: 'Open queue', onClick: () => router.push('/admin/listings?tab=queue&preset=assist_requested') },
            duration: 12_000,
          });
          if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            try {
              const n = new Notification(title, { body, tag: 'listing-request', icon: '/brand/npsprout-icon-192.png' });
              n.onclick = () => { window.focus(); router.push('/admin/listings?tab=queue&preset=assist_requested'); };
            } catch {}
          }
          seenRef.current = data.now;
          try { localStorage.setItem(SEEN_KEY, data.now); } catch {}
        }
      } catch {}
    };
    tick();
    const id = window.setInterval(tick, PULSE_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { cancelled = true; window.clearTimeout(permTimer); window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, [router]);

  // Looking at the queue counts as "seen".
  useEffect(() => {
    if (pathname.startsWith('/admin/listings')) {
      const now = new Date().toISOString();
      seenRef.current = now;
      try { localStorage.setItem(SEEN_KEY, now); } catch {}
    }
  }, [pathname]);

  const requestDesktop = async () => {
    if (!('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setDesktop(perm as 'default' | 'granted' | 'denied');
      if (perm === 'granted') toast.success('Desktop alerts on', { description: 'You will be notified when a new listing request lands while this tab is in the background.' });
      else if (perm === 'denied') toast.error('Desktop alerts blocked', { description: 'Allow notifications for this site in your browser settings to turn them on.' });
    } catch {}
  };

  return { waiting, desktop, requestDesktop };
}

/** Chat Support pulse: badges the Support nav item with the number of members waiting for a human. */
function useSupportPulse() {
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch('/api/support/agent/presence', { method: 'POST', cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const d: { waiting?: number } = await res.json();
        setWaiting(d.waiting ?? 0);
      } catch {}
    };
    tick();
    const id = window.setInterval(tick, PULSE_MS);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);
  return waiting;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const adminNavRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const { data: session } = useSession() || {};
  const { waiting, desktop, requestDesktop } = useListingsPulse(pathname);
  const supportWaiting = useSupportPulse();

  // Same look as the homepage and the member app: ambient glass page, light glass sidebar,
  // brand-blue active state and the original colour logo mark.
  return (
    <div className="brand-app relative isolate flex h-screen glass-page-bg text-foreground">
      <div className="ambient-orbs" aria-hidden="true">
        <div className="ambient-orb ambient-orb-a" />
        <div className="ambient-orb ambient-orb-b" />
        <div className="ambient-orb ambient-orb-c" />
      </div>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:relative z-50 h-full glass-sidebar flex flex-col transition-all duration-200
        ${collapsed ? 'w-16' : 'w-60'}
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Header */}
        <div className="flex items-center gap-2 px-4 py-4 border-b border-[#23864f]/10">
          <BrandMark animated className="brand-hover h-7 w-7" title="NP Sprout Admin" />
          {!collapsed && <span className="font-display font-semibold text-sm tracking-tight text-[#14362a]">Admin Hub</span>}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="ml-auto hidden lg:flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:bg-[#23864f]/[0.08] hover:text-[#23864f]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="lg:hidden ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-[#23864f]/[0.08] hover:text-[#23864f]">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Global search */}
        <div className="px-2 pt-3">
          <AdminGlobalSearch collapsed={collapsed} />
        </div>

        {/* Nav */}
        <nav ref={adminNavRef} aria-label="Admin sections" className="group/anav relative isolate flex-1 py-3 space-y-1 px-2 overflow-y-auto">
          {adminNavItems.map((item) => {
            const isActive = (item.href === '/admin/knowledge' ? pathname === item.href : pathname.startsWith(item.href)) || (item.href === '/admin/people' && pathname.startsWith('/admin/users'));
            const navClass = `relative z-[1] flex min-h-[44px] items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 ${
              isActive
                ? 'bg-primary/10 text-primary group-data-[glide-ready]/anav:bg-transparent'
                : 'text-muted-foreground hover:text-foreground'
            }`;
            if (item.href === '/admin/sitebot') {
              // SiteBot opens in its own tab (requested) so it can be automated/driven separately.
              return (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={collapsed ? `${item.label} (opens in new tab)` : undefined}
                  title={collapsed ? `${item.label} (opens in new tab)` : 'Opens in a new tab'}
                  className={navClass}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0" />
                  {!collapsed && <span className="flex-1">{item.label}</span>}
                  {!collapsed && <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />}
                </a>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={navClass}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {!collapsed && <span className="flex-1">{item.label}</span>}
                {item.href === '/admin/listings' && waiting ? (
                  <span
                    aria-label={`${waiting} listing requests waiting`}
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-300 px-1.5 text-[11px] font-semibold leading-5 text-[#14362a] ${collapsed ? 'absolute -right-1 -top-1' : ''}`}
                  >
                    {waiting > 99 ? '99+' : waiting}
                  </span>
                ) : null}
                {item.href === '/admin/support' && supportWaiting ? (
                  <span
                    aria-label={`${supportWaiting} members waiting for support`}
                    className={`inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-5 text-white ${collapsed ? 'absolute -right-1 -top-1' : ''}`}
                  >
                    {supportWaiting > 99 ? '99+' : supportWaiting}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <div className="pt-4" role="group" aria-labelledby="admin-future-roadmaps">
            {collapsed ? (
              <div className="mx-3 mb-2 border-t border-[#23864f]/15" aria-hidden="true" />
            ) : (
              <p id="admin-future-roadmaps" className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Future roadmaps
              </p>
            )}
            {collapsed && <span id="admin-future-roadmaps" className="sr-only">Future roadmaps</span>}
            <div className="space-y-1">
              {futureRoadmapItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? `${item.label} (future roadmap)` : item.href.startsWith('/admin/') ? 'Open the improvement plan' : 'Opens in the member app view'}
                  aria-current={pathname === item.href ? 'page' : undefined}
                  className={`relative z-[1] flex min-h-[44px] items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 ${pathname === item.href ? 'bg-primary/10 text-primary group-data-[glide-ready]/anav:bg-transparent' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0" />
                  {!collapsed && <span className="flex-1">{item.label}</span>}
                </Link>
              ))}
            </div>
          </div>
          <GlidePill
            containerRef={adminNavRef}
            itemSelector="a"
            activeSelector='a[aria-current="page"]'
            className="!mt-0 rounded-lg bg-[#23864f]/[0.08] ring-1 ring-[#23864f]/15"
          />
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-[#23864f]/10 space-y-2">
          {desktop !== 'unsupported' && (
            <button
              type="button"
              onClick={requestDesktop}
              disabled={desktop === 'granted'}
              title={desktop === 'granted' ? 'Desktop alerts are on' : desktop === 'denied' ? 'Blocked in browser settings' : 'Get a desktop notification for new listing requests'}
              aria-label={desktop === 'granted' ? 'Desktop alerts on' : desktop === 'denied' ? 'Alerts blocked' : 'Enable desktop alerts'}
              className="flex min-h-[44px] items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-[#23864f]/[0.06] hover:text-foreground w-full transition-colors disabled:cursor-default disabled:hover:bg-transparent"
            >
              {desktop === 'granted' ? <Bell className="h-5 w-5 flex-shrink-0 text-amber-500" /> : <BellOff className="h-5 w-5 flex-shrink-0" />}
              {!collapsed && <span>{desktop === 'granted' ? 'Desktop alerts on' : desktop === 'denied' ? 'Alerts blocked' : 'Enable desktop alerts'}</span>}
            </button>
          )}
          <Link
            href="/dashboard"
            aria-label={collapsed ? 'Back to App' : undefined}
            title={collapsed ? 'Back to App' : undefined}
            className="flex min-h-[44px] items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-[#23864f]/[0.06] hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span>Back to App</span>}
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            aria-label={collapsed ? 'Sign Out' : undefined}
            title={collapsed ? 'Sign Out' : undefined}
            className="flex min-h-[44px] items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-[#23864f]/[0.06] hover:text-foreground w-full transition-colors"
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 z-30 flex items-center gap-3 px-4 py-3 glass-nav">
          <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" className="flex h-11 w-11 items-center justify-center rounded-lg text-[#14362a]/75 hover:bg-[#23864f]/[0.08] hover:text-[#23864f]">
            <Menu className="h-5 w-5" />
          </button>
          <BackButton fallbackHref="/admin" />
          <BrandMark className="h-6 w-6" title="NP Sprout Admin" />
          <span className="font-display font-semibold text-sm text-[#14362a]">Admin Hub</span>
        </div>
        {/* Desktop back row */}
        <div className="hidden lg:flex items-center px-8 pt-6">
          <BackButton fallbackHref="/admin" />
        </div>
        <div className="p-4 md:p-6 lg:px-8 lg:pb-8 lg:pt-3 max-w-[1400px]">
          {children}
        </div>
      </main>
      <GuideDrawer />
    </div>
  );
}
