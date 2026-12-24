'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { GatedPage } from '@/components/gated-page';
import { SocialContentClient } from '@/components/social-content-client';
import { ContentCalendarClient } from '@/components/content-calendar-client';
import { TemplatesClient } from '@/components/templates-client';
import { Share2, Calendar, FileText } from 'lucide-react';

type TabKey = 'create' | 'calendar' | 'templates';

const TABS: { key: TabKey; label: string; icon: any; desc: string }[] = [
  { key: 'create', label: 'Create Posts', icon: Share2, desc: 'Generate social posts' },
  { key: 'calendar', label: 'Calendar', icon: Calendar, desc: 'Plan & schedule' },
  { key: 'templates', label: 'Templates', icon: FileText, desc: 'Ready-to-use copy' },
];

const VALID: TabKey[] = ['create', 'calendar', 'templates'];

export function ContentHubClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initial = (searchParams?.get('tab') as TabKey) || 'create';
  const [active, setActive] = useState<TabKey>(VALID.includes(initial) ? initial : 'create');

  // Keep state in sync if the query param changes (e.g. deep link / back-forward)
  useEffect(() => {
    const t = searchParams?.get('tab') as TabKey;
    if (t && VALID.includes(t) && t !== active) setActive(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const selectTab = (key: TabKey) => {
    setActive(key);
    const params = new URLSearchParams(Array.from(searchParams?.entries() ?? []));
    params.set('tab', key);
    router.replace(`/content?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      {/* Hub header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight">Content</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Everything for creating and planning your marketing content — write posts, map them onto a calendar, and pull from ready-made templates.
        </p>
      </div>

      {/* Segmented control */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-muted/60 border border-border w-full sm:w-fit">
        {TABS.map((t) => {
          const isActive = active === t.key;
          return (
            <button
              key={t.key}
              onClick={() => selectTab(t.key)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex-1 sm:flex-none justify-center',
                isActive
                  ? 'bg-card text-primary shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              aria-pressed={isActive}
            >
              <t.icon className="w-4 h-4 flex-shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active tab content (lazy — only the active client mounts) */}
      <div>
        {active === 'create' && (
          <GatedPage feature="social-content"><SocialContentClient /></GatedPage>
        )}
        {active === 'calendar' && (
          <GatedPage feature="content-calendar"><ContentCalendarClient /></GatedPage>
        )}
        {active === 'templates' && (
          <GatedPage feature="templates"><TemplatesClient /></GatedPage>
        )}
      </div>
    </div>
  );
}
