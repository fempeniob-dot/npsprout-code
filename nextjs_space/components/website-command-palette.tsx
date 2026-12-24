'use client';

import { useEffect, useMemo } from 'react';
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut
} from '@/components/ui/command';
import { CAPABILITIES } from '@/lib/website-agent-capabilities';
import { websitePlanAllows, type WebsitePlan } from '@/lib/website-plan';
import { askWebsiteAssistant } from '@/components/website-voice-panel';
import { DialogTitle, DialogDescription } from '@/components/ui/dialog';

export type PaletteArea = 'build' | 'design' | 'pages' | 'settings';

export interface PalettePlace {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: WebsitePlan;
  /** Builder areas, views and dialogs (Build, Design, Results, Health…). */
  places: PalettePlace[];
  /** Enabled sections in page order. */
  sections: { id: string; label: string }[];
  /** Navigate using the agent grammar: section:<id> | view:<id> | panel:<id>. */
  onNavigate: (to: string) => void;
  canUseAi: boolean;
}

export const PALETTE_SHORTCUT_LABEL = '⌘/';

/**
 * "Jump to…" palette for the website builder. Lists every builder area, page
 * section and assistant capability by its plain name so nothing is hidden
 * behind tabs. Open with ⌘/ (Ctrl+/) — ⌘K stays the dashboard-wide search.
 */
export function WebsiteCommandPalette({ open, onOpenChange, plan, places, sections, onNavigate, canUseAi }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  const capabilities = useMemo(() => CAPABILITIES.filter((c) => !['navigate', 'capabilities.list', 'help'].includes(c.id)), []);

  const close = () => onOpenChange(false);
  const runCapability = (c: (typeof CAPABILITIES)[number]) => {
    close();
    const allowed = !c.planFeature || websitePlanAllows(plan, c.planFeature);
    if (c.where) onNavigate(c.where);
    if (allowed && canUseAi && c.side !== 'server') {
      // Pre-fill the assistant (never auto-run) so the user can adjust the request.
      window.setTimeout(() => askWebsiteAssistant(c.example, false), c.where ? 450 : 0);
    } else if (allowed && canUseAi) {
      window.setTimeout(() => askWebsiteAssistant(c.example, false), 300);
    } else if (!c.where) {
      onNavigate('view:edit');
    }
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <DialogTitle className="sr-only">Jump to</DialogTitle>
      <DialogDescription className="sr-only">Search website builder areas, page sections and actions.</DialogDescription>
      <CommandInput placeholder="Jump to a section, setting or action…" />
      <CommandList className="max-h-[60vh]">
        <CommandEmpty>Nothing matches. Try “booking”, “fonts” or “FAQ”.</CommandEmpty>
        <CommandGroup heading="Go to">
          {places.map((p) => (
            <CommandItem key={p.id} value={`place ${p.label} ${p.hint || ''}`} onSelect={() => { close(); p.run(); }} className="min-h-11">
              <span>{p.label}</span>
              {p.hint && <span className="ml-2 truncate text-xs text-muted-foreground">{p.hint}</span>}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Page sections">
          {sections.map((s) => (
            <CommandItem key={s.id} value={`section ${s.label}`} onSelect={() => { close(); onNavigate(`section:${s.id}`); }} className="min-h-11">
              {s.label}
              <CommandShortcut>Scroll</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading={canUseAi ? 'Ask the assistant' : 'Where things live'}>
          {capabilities.map((c) => {
            const locked = !!c.planFeature && !websitePlanAllows(plan, c.planFeature);
            return (
              <CommandItem key={c.id} value={`${c.group} ${c.label} ${c.example}`} onSelect={() => runCapability(c)} className="min-h-11 items-start">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span>{c.label}</span>{locked && <span className="rounded-full border px-1.5 text-[10px] text-muted-foreground">Expanded</span>}</div>
                  <p className="truncate text-xs text-muted-foreground">{canUseAi && !locked ? `e.g. “${c.example}”` : c.group}</p>
                </div>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
