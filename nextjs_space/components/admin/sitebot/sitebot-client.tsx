'use client';

import { Suspense, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LayoutDashboard, Bot, FileText, CheckSquare, Globe, Wand2, Brain } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SiteBotDashboard } from './dashboard';
import { SiteBotChat } from './bot-chat';
import { SiteBotPosts } from './posts';
import { SiteBotTasks } from './tasks';
import { SiteBotListings } from './listings';
import { SiteBotSkills } from './skills';
import { SiteBotKnowledge } from './knowledge';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'bot', label: 'Bot Chat', icon: Bot },
  { key: 'posts', label: 'Posts', icon: FileText },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare },
  { key: 'listings', label: 'Listings', icon: Globe },
  { key: 'skills', label: 'Skills', icon: Wand2 },
  { key: 'knowledge', label: 'Knowledge Agent', icon: Brain },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function isTab(v: string | null): v is TabKey {
  return !!v && TABS.some((t) => t.key === v);
}

function SiteBotInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const raw = searchParams?.get('tab') ?? null;
  const tab: TabKey = isTab(raw) ? raw : 'dashboard';

  const go = useCallback(
    (next: string) => {
      const key: TabKey = isTab(next) ? next : 'dashboard';
      router.replace(key === 'dashboard' ? '/admin/sitebot' : `/admin/sitebot?tab=${key}`, { scroll: false });
    },
    [router],
  );

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">SiteBot</h1>
          <p className="text-sm text-muted-foreground mt-1">Agency ops: posts, routine tasks, client directory listings and the skills that write them.</p>
        </div>
      </div>

      <nav aria-label="SiteBot sections" className="flex gap-1 overflow-x-auto border-b border-border -mx-1 px-1">
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => go(t.key)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm border-b-2 -mb-px transition-colors',
                active ? 'border-primary text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {tab === 'dashboard' && <SiteBotDashboard onNavigate={go} />}
      {tab === 'bot' && <SiteBotChat />}
      {tab === 'posts' && <SiteBotPosts />}
      {tab === 'tasks' && <SiteBotTasks />}
      {tab === 'listings' && <SiteBotListings onOpenSkills={() => go('skills')} />}
      {tab === 'skills' && <SiteBotSkills />}
      {tab === 'knowledge' && <SiteBotKnowledge />}
    </div>
  );
}

export default function SiteBotClient() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading SiteBot…</div>}>
      <SiteBotInner />
    </Suspense>
  );
}
