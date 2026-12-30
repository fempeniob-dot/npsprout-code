'use client';

import { useState, useEffect, useRef, createContext, useContext } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import {
  Brain, LayoutDashboard, Users, Sparkles, Globe, BarChart3,
  Settings, Menu, X, LogOut, Crown, ChevronDown, Star, MessageSquare,
  GraduationCap, Lock, Shield, Share2, Wrench, FileText, ListChecks,
  Eye, Check, ArrowRight, MousePointerClick, Inbox as InboxIcon
} from 'lucide-react';
import { Portal as TooltipPortal } from '@radix-ui/react-tooltip';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useActor, ACTORS } from '@/components/actor-preview';
import { useEffectivePlan } from '@/hooks/use-effective-plan';
import { RepLoginItems } from '@/components/rep-login-items';
import { cn } from '@/lib/utils';
import { BrandLogo } from '@/components/brand-logo';
import { GlidePill } from '@/components/ui/glide-pill';
import { useFeatureAccess, refreshJourney } from '@/hooks/use-feature-access';
import { JOURNEY_DONE_STAGE, journeyUnlockHint, journeyNextActionFor } from '@/lib/journey';
import { UnlockCelebration } from '@/components/unlock-celebration';
import { DeferredBuildHelp } from '@/components/deferred-build-help';
import { MasteryBar } from '@/components/mastery-bar';
import { guidedHref, startGuideHere, GuideDrawer } from '@/components/coach-tour';
import { returnToAfterUnlock, onboardingNavAllowed } from '@/lib/onboarding/return-to';
import { useMastery } from '@/hooks/use-mastery';
import { HomeDataProvider } from '@/hooks/use-home-data';
import { useSetupHeroActive } from '@/components/activation-checklist';
import { CommandSearch } from './command-search';
import { BackButton } from './back-button';
import { InboxBell } from './np-inbox/inbox-bell';
import { previewReviewCount } from '@/lib/advanced/content-store';
import { PREVIEW_EVENT } from '@/lib/advanced/store';
import ChatSidebar from '@/components/ai-team/chat-sidebar';
import FinishedNotice from '@/components/ai-team/finished-notice';
import { ModeSwitch, OkPill, modeFor, useRememberedMode } from '@/components/ai-team/mode-switch';

// badge: shows the Content Studio "waiting for your review" count (preview data).
type NavItem = { href: string; label: string; icon: any; feature: string; badge?: boolean; subItems?: { href: string; label: string }[] };

// Advanced tier previews (sample data only until the plumbing lands).
// PARKED (Sept 2026): Content Studio + Planner are hidden from the sidebar for
// now. The route, components and preview data are untouched; to bring it back,
// restore this entry:
//   { href: '/content-studio', label: 'Content Studio', icon: PenSquare, feature: 'settings', badge: true },
// PARKED (Oct 2026): Go Live (/launch) is sample data only, so it is hidden from the sidebar too. The route and
// components are untouched; to bring it back, restore this entry (and import Rocket from lucide-react):
//   { href: '/launch', label: 'Go Live', icon: Rocket, feature: 'settings' },
const advancedItems: NavItem[] = [];

const websiteSubItems = [{ href: '/practice-brand-kit', label: 'Brand Kit' }, { href: '/my-website/settings', label: 'Website settings' }];

// Starter navigation: a short, plain-English list of the 7 things a PMHNP
// actually does to grow a practice. Power tools live under the collapsible
// "More tools" section below (closed by default) so the first-week experience
// stays calm. Held-back tools (Market Intel, Attribution, Playbook, /grow)
// keep their routes and stay reachable via ⌘K search — nothing is deleted.
const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Home',
    items: [
      { href: '/dashboard', label: 'Home', icon: LayoutDashboard, feature: 'dashboard' },
      { href: '/workspace', label: 'AI Workspace', icon: Sparkles, feature: 'dashboard' },
    ],
  },
  {
    label: 'Grow your practice',
    items: [
      ...advancedItems,
      { href: '/psych-today', label: 'Psychology Today', icon: Star, feature: 'psych-today' },
      { href: '/my-website', label: 'Website', icon: Globe, feature: 'website-builder', subItems: websiteSubItems },
      { href: '/listings', label: 'Directory Listings', icon: ListChecks, feature: 'listings' },
      { href: '/referrals', label: 'Referrals', icon: Users, feature: 'referrals', subItems: [{ href: '/referrals/discover', label: 'Discover' }, { href: '/referrals/pipeline', label: 'Pipeline' }, { href: '/referrals/outreach', label: 'Mail Outreach' }] },
      { href: '/inbox', label: 'Inbox', icon: InboxIcon, feature: 'settings' },
    ],
  },
  {
    label: 'Account',
    items: [
      // Roadmap is admin-only now (Admin Hub sidebar) — it shows internal plans.
      { href: '/guides', label: 'Guides', icon: MousePointerClick, feature: 'settings' },
      { href: '/release-notes', label: 'Release Notes', icon: FileText, feature: 'settings' },
      { href: '/settings', label: 'Settings', icon: Settings, feature: 'settings' },
    ],
  },
];

// Power tools tucked behind a collapsible expander — visible on demand,
// invisible by default. Everything stays one click away.
const moreTools: NavItem[] = [
  { href: '/growth-advisor', label: 'Ask the Coach', icon: Brain, feature: 'growth-advisor' },
  { href: '/bio-generator', label: 'Write My Bio', icon: Sparkles, feature: 'bio-generator' },
  { href: '/content', label: 'Content', icon: Share2, feature: 'social-content' },
  { href: '/community-groups', label: 'Community Groups', icon: MessageSquare, feature: 'community-groups' },
  { href: '/analytics', label: 'My Results', icon: BarChart3, feature: 'analytics' },
];

// MVP focused release: two tools + Learn. Every other tool keeps its route and
// is reachable from ⌘K, where it opens its coming-soon screen.
const focusedNavGroups: { label: string; items: NavItem[] }[] = [
  {
    label: '',
    items: [
      { href: '/dashboard', label: 'Home', icon: LayoutDashboard, feature: 'dashboard' },
      { href: '/my-website', label: 'Website', icon: Globe, feature: 'website-builder', subItems: websiteSubItems },
      { href: '/listings', label: 'Listings', icon: ListChecks, feature: 'listings' },
      { href: '/referrals', label: 'Referrals', icon: Users, feature: 'referrals', subItems: [{ href: '/referrals/discover', label: 'Discover' }, { href: '/referrals/pipeline', label: 'Pipeline' }, { href: '/referrals/outreach', label: 'Mail Outreach' }] },
      { href: '/inbox', label: 'Inbox', icon: InboxIcon, feature: 'settings' },
      ...advancedItems,
      { href: '/settings', label: 'Settings', icon: Settings, feature: 'settings' },
    ],
  },
  // Reviews, Measure (Where Patients Come From, Market Intelligence) and Learn (Growth Academy)
  // moved to Admin Hub → Future roadmaps (Oct 2026). Routes are untouched.
];

// Focused release: everything that is not one of the core links lives
// behind a collapsed "More" expander (closed by default, remembered per browser).
const focusedMore: NavItem[] = [
  { href: '/workspace', label: 'AI Workspace', icon: Sparkles, feature: 'dashboard' },
  { href: '/guides', label: 'Guides', icon: MousePointerClick, feature: 'settings' },
  { href: '/release-notes', label: 'Release Notes', icon: FileText, feature: 'settings' },
];

// For academy users, reorganize: Academy first, then only unlocked tools.
const getNavForUser = (isAcademy: boolean, completedCount: number, unlockedFeatures: string[], focused: boolean) => {
  const baseGroups = focused ? focusedNavGroups : navGroups;
  const baseMore = focused ? focusedMore : moreTools;
  if (!isAcademy) return baseGroups;

  const academyItem = { href: '/learning', label: 'Growth Academy', icon: GraduationCap, feature: 'learning' };

  // Fresh academy users: show ONLY the Academy section — zero distraction
  if (completedCount === 0) {
    return [
      {
        label: 'Academy',
        items: [academyItem, { href: '/settings', label: 'Settings', icon: Settings, feature: 'settings' }],
      },
    ];
  }

  // Academy users see the same starter groups, but only the tools they have
  // unlocked. Academy stays pinned at the top; learning is excluded from the
  // journey groups to avoid duplicates.
  const groups: { label: string; items: NavItem[] }[] = [
    { label: 'Academy', items: [academyItem] },
  ];

  baseGroups.forEach((group) => {
    const items = group.items.filter(
      (item) =>
        item.feature !== 'learning' &&
        (item.feature === 'settings' || unlockedFeatures.includes(item.feature))
    );
    if (items.length > 0) groups.push({ label: group.label, items });
  });

  const unlockedMore = baseMore.filter((item) => unlockedFeatures.includes(item.feature));
  if (unlockedMore.length > 0) groups.push({ label: 'More tools', items: unlockedMore });

  return groups;
};

// One aggregate request (/api/home) feeds the shell, the Home cards and every
// feature gate on the page; the inner shell and its children read it via context.
// Focus mode: a page (e.g. the website builder's editor) can hide the app sidebar
// and top header to become a full-page-width, distraction-free workspace.
// `bare`: the page brings its own header, with a button that opens the menu (np:open-menu).
interface BuilderFocusValue { focus: boolean; setFocus: (v: boolean) => void; bare: boolean; setBare: (v: boolean) => void; }
const BuilderFocusContext = createContext<BuilderFocusValue>({ focus: false, setFocus: () => {}, bare: false, setBare: () => {} });
export function useBuilderFocus() { return useContext(BuilderFocusContext); }

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [focus, setFocus] = useState(false), [bare, setBare] = useState(false);
  return (
    <HomeDataProvider>
      <BuilderFocusContext.Provider value={{ focus, setFocus, bare, setBare }}>
        <DashboardShellInner>{children}</DashboardShellInner>
        <DeferredBuildHelp />
      </BuilderFocusContext.Provider>
    </HomeDataProvider>
  );
}

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession() || {};
  const pathname = usePathname();
  const router = useRouter();
  const isOnboarding = pathname?.startsWith('/onboarding') ?? false;
  const { focus, bare } = useBuilderFocus();
  // Fills the window, with the menu behind a button.
  const agentsMode = modeFor(pathname) === 'agents' || bare;
  useRememberedMode();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => {
    const open = () => setSidebarOpen(true);
    window.addEventListener('np:open-menu', open);
    return () => window.removeEventListener('np:open-menu', open);
  }, []);
  const navScrollRef = useRef<HTMLDivElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // Accordion state for parent nav items with sub-items: only one section open at
  // a time, all collapsed by default for a minimal look.
  const [openSection, setOpenSection] = useState<string | null>(null);
  const { access, isUnlocked, journey, isJourneyLocked } = useFeatureAccess();
  const { actor, setActor } = useActor();
  const previewingNewUser = actor === 'free_new_user';
  const journeyStage = journey?.stage ?? null;
  // On Home during setup the hero checklist is the single guide, so the sidebar setup card and header next-step chip stay hidden there.
  const setupHeroActive = useSetupHeroActive();
  const onHomeSetup = pathname === '/dashboard' && (setupHeroActive === true || (!!journey && journey.stage < JOURNEY_DONE_STAGE));

  // Website-first setup path: re-check on navigation / tab focus while tools are
  // still locked, so they unlock right after the website is built.
  useEffect(() => {
    if (journeyStage === null || journeyStage >= JOURNEY_DONE_STAGE || previewingNewUser) return;
    void refreshJourney();
    const onFocus = () => { if (document.visibilityState === 'visible') void refreshJourney(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [pathname, journeyStage, previewingNewUser]);

  // Centralized "return to where you were going" after a stage unlock. When the
  // journey stage INCREASES (an unlock just happened) and the member had arrived
  // from a locked tool carrying ?returnTo, send them there now that it is open.
  // returnToAfterUnlock() is itself flag-gated (null when onboarding_v2 is OFF),
  // so real users keep today's navigation exactly. onboardingNavAllowed() is a
  // dev-only loop guard. This replaces wiring every individual unlock point.
  const prevStageRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevStageRef.current;
    prevStageRef.current = journeyStage;
    if (prev === null || journeyStage === null || journeyStage <= prev) return;
    let cancelled = false;
    void (async () => {
      const target = await returnToAfterUnlock();
      if (cancelled || !target) return;
      const here = pathname || '/dashboard';
      if (target === here) return;
      if (!onboardingNavAllowed(here, target)) return;
      router.push(target);
    })();
    return () => { cancelled = true; };
  }, [journeyStage, pathname, router]);

  // Unlock celebrations (confetti + card) live in <UnlockCelebration />, mounted below.
  const mastery = useMastery();

  const userName = session?.user?.name ?? 'User';
  const userEmail = session?.user?.email ?? '';
  // Single source of truth for the plan in effect (persona override when previewing,
  // else the real session plan). Keeps the sidebar chip consistent with every other
  // plan surface. For 'self' this equals (session.user.plan ?? 'free') — unchanged.
  const { plan: userPlan } = useEffectivePlan();
  const signupSource = (session?.user as any)?.signupSource ?? 'direct';
  const isAcademyUser = signupSource === 'academy';
  const initials = userName?.split(' ')?.map((n: string) => n?.[0] ?? '')?.join('')?.toUpperCase()?.slice(0, 2) ?? 'U';

  const completedCount = access?.completedCount ?? 0;
  const unlockedFeatures = access?.unlocked ?? [];
  // Until access loads we assume the focused release so the nav never flashes ten tools.
  const focused = access ? access.mvpMode === 'focused' : true;
  const groups = getNavForUser(isAcademyUser, completedCount, unlockedFeatures, focused);

  // Auto-expand only the section that owns the current page (e.g. a sub-item
  // route), so the active item is never hidden. Everything else stays collapsed
  // and the user can still close the active section manually.
  let activeParentHref: string | null = null;
  for (const g of groups) {
    for (const it of g.items as NavItem[]) {
      if (it.subItems?.some((s) => pathname === s.href || pathname?.startsWith(s.href + '/'))) {
        activeParentHref = it.href;
        break;
      }
    }
    if (activeParentHref) break;
  }
  useEffect(() => {
    if (activeParentHref) setOpenSection(activeParentHref);
  }, [activeParentHref]);

  // Remember whether the user keeps "More tools" open across visits. Auto-open
  // it when the current page lives inside it so the active item is never hidden.
  useEffect(() => {
    try {
      if (localStorage.getItem('more-tools-open') === '1') setMoreOpen(true);
    } catch {}
  }, []);
  const moreItems = focused ? focusedMore : moreTools;
  useEffect(() => {
    if (moreItems.some((t) => pathname === t.href || pathname?.startsWith(t.href + '/'))) {
      setMoreOpen(true);
    }
  }, [pathname, moreItems]);

  // Content Studio review badge (preview data lives in localStorage).
  const [reviewCount, setReviewCount] = useState(0);
  useEffect(() => {
    const refresh = () => {
      try { setReviewCount(previewReviewCount(new Date().toISOString())); } catch { setReviewCount(0); }
    };
    refresh();
    window.addEventListener(PREVIEW_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PREVIEW_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const toggleMore = () => {
    setMoreOpen((o) => {
      try { localStorage.setItem('more-tools-open', o ? '0' : '1'); } catch {}
      return !o;
    });
  };

  const renderItem = (item: NavItem) => {
    const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
    const locked = isAcademyUser && !isUnlocked(item.feature);

    // New members: grayed out with an unlock bubble until the earlier step is done.
    if (journey && !isAcademyUser && !isActive && isJourneyLocked(item.feature)) {
      const gate = journeyNextActionFor(item.feature, journey.stage);
      const next = { href: gate.href, label: gate.cta };
      return (
        <Tooltip key={item.href}>
          <TooltipTrigger asChild>
            <Link
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              aria-label={`${item.label} (locked). ${journeyUnlockHint(item.feature, journey.stage)}`}
              data-nav-item=""
              className="relative z-[1] flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground/50 transition-colors"
            >
              <item.icon className="w-4 h-4 flex-shrink-0 opacity-40" />
              <span className="flex-1 opacity-60">{item.label}</span>
              <Lock className="w-3 h-3 text-muted-foreground/50" />
            </Link>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent
              side="right"
              align="center"
              sideOffset={10}
              className="z-[60] w-60 rounded-xl border-[#23864f]/20 p-3 shadow-lg"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Lock className="w-3 h-3 text-[#23864f]" />
                Unlock {item.label}
              </div>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">
                {journeyUnlockHint(item.feature, journey.stage)}
              </p>
              <MasteryBar feature={item.feature} compact className="mt-2" />
              <Link
                href={guidedHref(next.href)}
                onClick={(e) => {
                  setSidebarOpen(false);
                  if (startGuideHere(next.href)) e.preventDefault();
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#23864f] hover:underline"
              >
                {next.label}
                <ArrowRight className="w-3 h-3" />
              </Link>
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>
      );
    }

    const subItems = !locked && item.subItems?.length ? item.subItems : null;
    const sectionOpen = subItems ? openSection === item.href : false;

    return (
      <div key={item.href}>
      <Link href={item.href} onClick={() => setSidebarOpen(false)}>
        <div
          data-nav-item=""
          data-active={isActive ? 'true' : undefined}
          className={cn(
            'relative z-[1] flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-200',
            isActive
              ? 'bg-primary/10 text-primary group-data-[glide-ready]/nav:bg-transparent'
              : locked
                ? 'text-muted-foreground/50'
                : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <item.icon className={cn('w-4 h-4 flex-shrink-0', locked && 'opacity-40')} />
          <span className={cn('flex-1', locked && 'opacity-60')}>{item.label}</span>
          {item.badge && !locked && reviewCount > 0 && (
            <span
              className="min-w-[20px] rounded-full bg-[#23864f] px-1.5 py-0.5 text-center text-xs font-semibold leading-none text-white"
              aria-label={`${reviewCount} waiting for your review`}
            >
              {reviewCount > 99 ? '99+' : reviewCount}
            </span>
          )}
          {locked && <Lock className="w-3 h-3 text-muted-foreground/40" />}
          {subItems && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpenSection((prev) => (prev === item.href ? null : item.href));
              }}
              aria-label={sectionOpen ? `Collapse ${item.label}` : `Expand ${item.label}`}
              aria-expanded={sectionOpen}
              className="-mr-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            >
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', sectionOpen && 'rotate-180')} />
            </button>
          )}
        </div>
      </Link>
      {subItems && sectionOpen && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {subItems.map((sub) => {
            const subActive = pathname === sub.href;
            return (
              <Link key={sub.href} href={sub.href} onClick={() => setSidebarOpen(false)}>
                <div
                  data-nav-item=""
                  data-active={subActive ? 'true' : undefined}
                  className={cn(
                    'relative z-[1] flex items-center gap-2 rounded-lg py-1.5 pl-10 pr-3 text-sm font-medium transition-colors duration-200',
                    subActive
                      ? 'bg-primary/10 text-primary group-data-[glide-ready]/nav:bg-transparent'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span className="h-1 w-1 flex-shrink-0 rounded-full bg-current opacity-50" />
                  <span className="flex-1">{sub.label}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      </div>
    );
  };

  return (
    <div data-member-shell className="brand-app relative isolate min-h-screen glass-page-bg overflow-x-hidden">
      <UnlockCelebration />
      <div className="ambient-orbs" aria-hidden="true">
        <div className="ambient-orb ambient-orb-a" />
        <div className="ambient-orb ambient-orb-b" />
        <div className="ambient-orb ambient-orb-c" />
      </div>
      {/* Mobile overlay */}
      {sidebarOpen && !isOnboarding && (
        <div className={cn('fixed inset-0 z-40 bg-black/50', !agentsMode && 'lg:hidden')} onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <ChatSidebar userId={session?.user?.id || ''} className={cn(
        'fixed inset-y-0 left-0 z-50 w-64 glass-sidebar transform transition-transform flex flex-col',
        !agentsMode && 'lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        (isOnboarding || focus) && 'hidden'
      )}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[#23864f]/10 flex-shrink-0">
          <Link href={isAcademyUser ? '/learning' : '/dashboard'} className="brand-hover flex min-h-[44px] items-center" aria-label="NP Sprout home">
            <BrandLogo animated className="h-7 w-auto" />
          </Link>
          <Button variant="ghost" size="icon" className={cn('h-11 w-11 flex-shrink-0', !agentsMode && 'lg:hidden')} aria-label="Close navigation" onClick={() => setSidebarOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Scrollable nav area */}
        <TooltipProvider delayDuration={100}>
        <div ref={navScrollRef} className="group/nav relative isolate flex-1 overflow-y-auto p-3 space-y-4">
          {groups.map((group) => (
            <div key={group.label || 'main'}>
              {group.label && <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.18em] px-3 mb-1">{group.label}</p>}
              <div className="space-y-0.5">
                {group.items.map(renderItem)}
              </div>
            </div>
          ))}



          {/* More tools expander (non-academy: academy users get a filtered flat list above) */}
          {!isAcademyUser && moreItems.length > 0 && (
            <div className="pt-2 border-t border-border/50">
              <button
                onClick={toggleMore}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-muted-foreground uppercase tracking-wider hover:bg-accent/50 transition-colors"
                aria-expanded={moreOpen}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span className="flex-1 text-left">{focused ? 'More' : 'More tools'}</span>
                <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', moreOpen && 'rotate-180')} />
              </button>
              {moreOpen && (
                <div className="space-y-0.5 mt-1">
                  {moreItems.map(renderItem)}
                </div>
              )}
            </div>
          )}

          {/* Academy progress indicator for academy users */}
          {isAcademyUser && access && (
            <div className="pt-2 border-t border-border/50">
              <div className="px-3 py-2">
                <div className="flex items-center gap-2 mb-2">
                  <GraduationCap className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Academy Progress</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${Math.round((access.completedCount / 7) * 100)}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">{access.completedCount}/7</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {access.completedCount === 0 && 'Start your first course!'}
                  {access.completedCount > 0 && access.completedCount < 7 && `${7 - access.completedCount} courses left to unlock everything`}
                  {access.completedCount >= 7 && 'All courses complete! 🎉'}
                </p>
              </div>
            </div>
          )}
          <GlidePill
            containerRef={navScrollRef}
            itemSelector="[data-nav-item]"
            activeSelector='[data-nav-item][data-active="true"]'
            className="!mt-0 rounded-lg bg-[#23864f]/[0.08] ring-1 ring-[#23864f]/15"
          />
        </div>
        </TooltipProvider>

        {/* Upgrade Banner */}
        {userPlan === 'free' && !pathname?.startsWith('/onboarding') && (
          <Link
            href="/settings?tab=subscription"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2 px-3 py-2.5 border-t border-border flex-shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <Crown className="w-4 h-4 text-primary/70 flex-shrink-0" />
            <span className="text-xs leading-tight">
              <span className="font-medium text-foreground">Upgrade to Pro</span>
              <span className="block text-[11px] text-muted-foreground">See Pro plans</span>
            </span>
          </Link>
        )}

        {/* User Menu */}
        <div className="p-3 border-t border-border flex-shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button data-sensitive variant="ghost" className="w-full justify-start gap-2 h-auto py-2">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-xs bg-primary/10 text-primary">{initials}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-xs font-medium truncate">{userName}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {mastery ? <span className="text-[#23864f] font-medium">{mastery.rank}</span> : userEmail}
                  </p>
                </div>
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild>
                <Link href="/settings">Settings</Link>
              </DropdownMenuItem>
              {session?.user?.internalTools && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="flex items-center">
                      <Shield className="w-4 h-4 mr-2 text-[#23864f]" /> Admin Hub
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Eye className="w-3.5 h-3.5" /> Preview app as
                  </DropdownMenuLabel>
                  {ACTORS.map((a) => (
                    <DropdownMenuItem
                      key={a.id}
                      onClick={() => setActor(a.id)}
                      className="flex items-center justify-between"
                    >
                      <span className="flex flex-col">
                        <span className="text-sm">{a.label}</span>
                        <span className="text-[11px] text-muted-foreground">{a.description}</span>
                      </span>
                      {a.id === actor && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </DropdownMenuItem>
                  ))}
                  <RepLoginItems />
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/' })} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" /> Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </ChatSidebar>

      {/* Main */}
      <div className={cn('min-w-0 w-full overflow-x-hidden', !isOnboarding && !focus && !agentsMode && 'lg:pl-64', agentsMode && 'flex h-[100dvh] flex-col')}>
        {!focus && !bare && <header data-member-header className="sticky top-0 z-30 flex-shrink-0 glass-nav">
          <div className="relative flex h-14 items-center gap-3 px-4">
          {!isOnboarding && (
            <Button variant="ghost" size="icon" className={cn('h-11 w-11 flex-shrink-0 -ml-2', !agentsMode && 'lg:hidden')} aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
          )}
          {!isOnboarding && agentsMode && <Link href="/agents" className="flex min-h-[44px] flex-shrink-0 items-center" aria-label="NP Sprout"><BrandLogo className="h-7 w-auto" /></Link>}
          {!isAcademyUser && !isOnboarding && <div className="hidden md:block"><ModeSwitch /></div>}
          {!isOnboarding && !agentsMode && <BackButton className="shrink-0 max-sm:w-11 max-sm:justify-center max-sm:gap-0 max-sm:px-0 max-sm:[&>span]:sr-only" forceHref={!!journey && journey.stage < JOURNEY_DONE_STAGE ? '/dashboard' : undefined} />}
          {isOnboarding && (
            <Link
              href="/practice-info"
              className="flex items-center gap-2 h-9 px-3 rounded-full border border-border bg-card hover:border-primary/40 hover:shadow-sm transition-all text-xs font-medium text-foreground"
            >
              Edit Practice Information
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
            </Link>
          )}
          {!isAcademyUser && !isOnboarding && <div data-header-search className={cn(agentsMode && 'hidden')}><CommandSearch /></div>}
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            {!isAcademyUser && !isOnboarding && <OkPill />}
            {!isAcademyUser && !isOnboarding && <span className="shrink-0 [&>*]:shrink-0"><InboxBell /></span>}
            {userPlan === 'pro' && (
              <div className="hidden items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium sm:flex">
                <Crown className="w-3 h-3" /> Pro
              </div>
            )}
          </div>
          </div>
          {!isAcademyUser && !isOnboarding && <div className="px-3 pb-2 md:hidden"><ModeSwitch wide /></div>}
        </header>}
        <main className={cn('min-w-0 overflow-x-hidden', agentsMode ? 'min-h-0 flex-1' : focus ? 'p-0' : 'p-3 sm:p-4 md:p-6 max-w-6xl mx-auto')}>
          {children}
        </main>
      </div>
      {!isOnboarding && <FinishedNotice />}
      <GuideDrawer />
    </div>
  );
}
