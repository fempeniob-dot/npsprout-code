'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Globe2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WebsiteCheck {
  website: { url: string; host: string } | null;
  internalPublished: boolean;
  slug: string | null;
}

/**
 * My Website banner links: the Brand Kit "Website (optional)" link (only when the server
 * verified it is a live public site) and the option to create a custom NP Sprout website.
 * Once the NP Sprout website is published it replaces the external link, so neither shows.
 */
export function WebsiteBannerLinks({ tone = 'light', onCreate, compact = false }: { tone?: 'light' | 'dark'; onCreate?: () => void; compact?: boolean }) {
  const [check, setCheck] = useState<WebsiteCheck | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/practice-assets/website-check')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data) setCheck(data); })
      .catch((err) => console.error('Website link check failed:', err));
    return () => { active = false; };
  }, []);

  if (check?.internalPublished) return null;
  const website = check?.website ?? null;
  if (!website && !onCreate) return null;

  const dark = tone === 'dark';
  const replaceNote = 'When your NP Sprout website goes live, it replaces this link as your practice website.';
  return (
    <div className={cn('flex flex-wrap items-center gap-2', !compact && 'mt-4')} data-testid="website-banner-links">
      {website && (
        <a
          href={website.url}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="website-banner-external"
          title={compact ? replaceNote : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg font-medium transition',
            compact ? 'min-h-8 px-2.5 text-xs' : 'min-h-10 px-3 text-sm',
            dark ? 'bg-white/15 text-white hover:bg-white/25' : 'border border-[#23864f]/20 bg-[#23864f]/[0.05] text-[#23864f] hover:bg-[#23864f]/10'
          )}
        >
          <Globe2 className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          <span>{compact ? 'Current site: ' : 'Your website: '}<span className="font-semibold">{website.host}</span></span>
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>
      )}
      {onCreate && (
        <button
          type="button"
          onClick={onCreate}
          data-testid="website-banner-create"
          className={cn(
            'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition',
            dark ? 'bg-white text-[#1c6d41] shadow-sm hover:bg-white/90' : 'bg-[#23864f] text-white hover:bg-[#1c6d41]'
          )}
        >
          <Plus className="h-4 w-4" /> Create a new custom website
        </button>
      )}
      {website && !compact && (
        <p className={cn('basis-full text-xs', dark ? 'text-white/75' : 'text-muted-foreground')}>
          {replaceNote}
        </p>
      )}
    </div>
  );
}
