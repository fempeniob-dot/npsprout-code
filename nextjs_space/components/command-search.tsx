'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { REVIEW_CHAT_HREF } from '@/lib/task-links';
import {
  CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem,
} from '@/components/ui/command';
import {
  Brain, LayoutDashboard, Users, Search, Sparkles, Globe, BarChart3, Settings,
  Star, MessageSquare, FileText, BookOpen, ThumbsUp, GraduationCap, Map, Share2,
  PenTool, Calendar, Zap, Target, UserPlus, RefreshCw, Wand2, ArrowRight, Compass, MousePointerClick,
} from 'lucide-react';

interface Destination {
  label: string;
  href: string;
  icon: any;
  keywords?: string;
}

const PAGES: { group: string; items: Destination[] }[] = [
  {
    group: 'Home',
    items: [
      { label: 'Home', href: '/dashboard', icon: LayoutDashboard, keywords: 'home dashboard daily moves tasks streak today' },
      { label: 'Ask the Coach', href: '/growth-advisor', icon: Brain, keywords: 'coach ai chat advice growth advisor' },
    ],
  },
  {
    group: 'Grow your practice',
    items: [
      { label: 'Get Found on Google', href: '/get-found-on-google', icon: Map, keywords: 'google business profile maps reviews home office service area verification' },
      { label: 'Psychology Today', href: '/psych-today', icon: Star, keywords: 'psychology today pt optimizer listing profile' },
      { label: 'Website', href: '/my-website', icon: Globe, keywords: 'website builder site pages publish' },
      { label: 'Referrals', href: '/referrals', icon: Users, keywords: 'contacts pipeline partners crm referrals hub builder' },
      { label: 'Reviews', href: '/reviews', icon: ThumbsUp, keywords: 'google reviews review booster reputation nps' },
      { label: 'Community Groups', href: '/community-groups', icon: MessageSquare, keywords: 'facebook linkedin reddit' },
    ],
  },
  {
    group: 'Shortcuts',
    items: [
      { label: 'Follow-Up Sequences', href: '/referrals?tab=follow-ups', icon: Zap, keywords: 'outreach cadence nurture' },
      { label: 'Referral Cards', href: '/referrals?tab=cards', icon: PenTool, keywords: 'greeting cards mail print card orders' },
      { label: 'Write My Bio', href: '/bio-generator', icon: Sparkles, keywords: 'ai bio generator profile write' },
      { label: 'Content', href: '/content', icon: Share2, keywords: 'content hub social posts create' },
      { label: 'Create Posts', href: '/content?tab=create', icon: Share2, keywords: 'social posts linkedin instagram content studio' },
      { label: 'Content Calendar', href: '/content?tab=calendar', icon: Calendar, keywords: 'schedule plan posts calendar' },
      { label: 'Templates', href: '/content?tab=templates', icon: FileText, keywords: 'emails letters scripts templates' },
    ],
  },
  {
    group: 'Grow & Learn',
    items: [
      { label: 'My Results', href: '/analytics', icon: BarChart3, keywords: 'analytics stats charts goals metrics results' },
      { label: 'Where patients come from', href: '/lead-attribution', icon: Target, keywords: 'lead attribution source leads tracking' },
      { label: 'Check my local market', href: '/market-intelligence', icon: Search, keywords: 'market intelligence zip demand competitors area' },
      { label: 'Growth Academy', href: '/learning', icon: GraduationCap, keywords: 'courses lessons learn' },
      { label: 'Playbook', href: '/growth-guide', icon: BookOpen, keywords: 'tutorials help how to growth guide' },
      { label: 'Guides — step-by-step walkthroughs', href: '/guides', icon: MousePointerClick, keywords: 'guide me walkthrough tutorial how to show me steps' },
      { label: 'Grow My Practice (guided journey)', href: '/grow', icon: Compass, keywords: 'journey grow practice next best move path persona goal guided' },
    ],
  },
  {
    group: 'Account',
    items: [
      { label: 'Release Notes', href: '/release-notes', icon: FileText, keywords: 'changelog changes whats new version updates' },
      { label: 'Settings', href: '/settings', icon: Settings, keywords: 'profile account notifications plan' },
    ],
  },
];

const QUICK_ACTIONS: Destination[] = [
  { label: 'Add a referral contact', href: '/referrals', icon: UserPlus, keywords: 'new partner' },
  { label: 'Generate a professional bio', href: '/bio-generator', icon: Sparkles, keywords: 'write bio' },
  { label: 'Draft a social post', href: '/content?tab=create', icon: Share2, keywords: 'create content' },
  { label: 'Ask for a Google review', href: REVIEW_CHAT_HREF, icon: ThumbsUp, keywords: 'request google review sprout' },
  { label: 'Refresh Psychology Today', href: '/psych-today', icon: RefreshCw, keywords: 'update listing' },
  { label: 'Build my website', href: '/my-website', icon: Wand2, keywords: 'site webster draft' },
];

// Route prefixes that belong to tools parked as "coming soon" while the app is in focused-release mode.
const COMING_SOON_PREFIXES = [
  '/psych-today', '/get-found-on-google', '/reviews', '/community-groups', '/bio-generator',
  '/content', '/content-calendar', '/social-content', '/growth-advisor', '/analytics',
];
const isComingSoonHref = (href: string) => COMING_SOON_PREFIXES.some((p) => href === p || href.startsWith(`${p}?`) || href.startsWith(`${p}/`));

function SoonTag() {
  return (
    <span className="ml-auto inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
      Soon
    </span>
  );
}

export function CommandSearch() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { access } = useFeatureAccess();
  const focused = access ? access.mvpMode === 'focused' : true;
  const quickActions = focused ? QUICK_ACTIONS.filter((a) => !isComingSoonHref(a.href)) : QUICK_ACTIONS;

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const go = useCallback((href: string) => {
    setOpen(false);
    router.push(href);
  }, [router]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 h-9 px-3 rounded-full border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all"
        aria-label="Search or jump to a tool"
      >
        <Search className="w-3.5 h-3.5" />
        <span className="hidden md:inline text-xs">Search or jump to…</span>
        <kbd className="hidden md:inline-flex items-center gap-0.5 ml-1 px-1.5 h-5 rounded border border-border bg-muted text-xs font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search tools, pages, and actions…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Quick actions">
            {quickActions.map((a) => (
              <CommandItem
                key={`qa-${a.label}`}
                value={`${a.label} ${a.keywords ?? ''}`}
                onSelect={() => go(a.href)}
              >
                <a.icon className="w-4 h-4 mr-2 text-primary" />
                <span>{a.label}</span>
                <ArrowRight className="w-3.5 h-3.5 ml-auto text-muted-foreground" />
              </CommandItem>
            ))}
          </CommandGroup>
          {PAGES.map((section) => (
            <CommandGroup key={section.group} heading={section.group}>
              {section.items.map((item) => (
                <CommandItem
                  key={item.href + item.label}
                  value={`${item.label} ${item.keywords ?? ''}`}
                  onSelect={() => go(item.href)}
                >
                  <item.icon className="w-4 h-4 mr-2 text-muted-foreground" />
                  <span>{item.label}</span>
                  {(item.href === '/reviews' || (focused && isComingSoonHref(item.href))) && <SoonTag />}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
