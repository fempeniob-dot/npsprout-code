'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, ChevronDown, Download, FolderOpen, Loader2, MapPin, Pencil, Shield, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { CampaignSource, CampaignSummary } from '@/lib/lead-search/campaigns';
import { campaignLocationLabel } from '@/lib/lead-search/campaigns';

export const ALL_CAMPAIGNS = '__all__';
export type DateWindow = 'any' | '7' | '30' | '90';
export const DATE_WINDOWS: { id: DateWindow; label: string }[] = [
  { id: 'any', label: 'Any time' },
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
];

export const SOURCE_LABEL: Record<CampaignSource, string> = { npi: 'NPI Registry', google: 'Google Maps', ai: 'Partner type' };

export function formatSearchedAt(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function withinWindow(iso: string, win: DateWindow) {
  if (win === 'any') return true;
  return Date.now() - new Date(iso).getTime() <= Number(win) * 86400000;
}

/** Tiny pill on a lead card: which source and which campaign it came from. */
export function ProvenancePill({ source, campaign, inContacts }: { source: CampaignSource; campaign?: string | null; inContacts?: boolean }) {
  const Icon = source === 'npi' ? Shield : source === 'google' ? MapPin : Sparkles;
  return (
    <span className="inline-flex max-w-full items-center gap-1 flex-wrap">
      <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800/60 dark:text-slate-300" title={campaign ? `From ${SOURCE_LABEL[source]} · campaign “${campaign}”` : `From ${SOURCE_LABEL[source]}`}>
        <Icon className="h-2.5 w-2.5 shrink-0" />
        <span className="truncate">{SOURCE_LABEL[source]}{campaign ? ` · ${campaign}` : ''}</span>
      </span>
      {inContacts && <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"><Check className="h-2.5 w-2.5" /> In your contacts</span>}
    </span>
  );
}

/** Greyed placeholder cards shown while the first results are loading. */
export function LeadSkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="h-full border-dashed">
          <CardContent className="pt-4 pb-4">
            <div className="animate-pulse space-y-2.5">
              <div className="flex items-center gap-2"><div className="h-3.5 w-2/5 rounded bg-muted" /><div className="h-3.5 w-16 rounded-full bg-muted" /></div>
              <div className="h-3 w-1/3 rounded bg-muted" />
              <div className="h-3 w-4/5 rounded bg-muted" />
              <div className="flex gap-2 pt-1"><div className="h-7 w-24 rounded-full bg-muted" /><div className="h-7 w-20 rounded-full bg-muted" /></div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** "Save this search as…" field shown next to the Find button. */
export function CampaignNameField({ value, placeholder, onChange, disabled }: { value: string; placeholder: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      <Label htmlFor="rp-campaign-name" className="mb-1 block text-[11px] font-medium text-emerald-800 dark:text-emerald-300">Save this search as</Label>
      <Input id="rp-campaign-name" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={80} disabled={disabled} className="h-9 bg-white/80 text-sm dark:bg-slate-900/40" />
    </div>
  );
}

/** Asks whether to refresh today's campaign for the same location or start a new one. */
export function DuplicateCampaignDialog({ existing, onRefresh, onNew, onCancel }: { existing: CampaignSummary | null; onRefresh: () => void; onNew: () => void; onCancel: () => void }) {
  return (
    <AlertDialog open={Boolean(existing)} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>You already searched here today</AlertDialogTitle>
          <AlertDialogDescription>
            “{existing?.name}” covers {existing ? campaignLocationLabel(existing) : 'this location'} and has {existing?.total ?? 0} leads. Refresh it with fresh results, or keep it and start a new campaign?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
          <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
          <Button type="button" variant="outline" onClick={onNew}>Start a new campaign</Button>
          <AlertDialogAction onClick={onRefresh}>Refresh this campaign</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type BarProps = {
  campaigns: CampaignSummary[];
  activeId: string;
  onSelect: (id: string) => void;
  dateWindow: DateWindow;
  onDateWindow: (w: DateWindow) => void;
  loadingCampaign?: boolean;
  onManage: () => void;
  /** Extra filter controls (source + quality) rendered inline on desktop and inside the sheet on mobile. */
  filters: React.ReactNode;
  downloadZip?: string;
};

/** Campaign selector + date filter + download menu; collapses into a Filters sheet on phones. */
export function CampaignBar({ campaigns, activeId, onSelect, dateWindow, onDateWindow, loadingCampaign, onManage, filters, downloadZip }: BarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const visible = useMemo(() => campaigns.filter((c) => withinWindow(c.searchedAt, dateWindow)), [campaigns, dateWindow]);
  const active = campaigns.find((c) => c.id === activeId) || null;
  const totalAll = visible.reduce((n, c) => n + c.total, 0);

  const selector = (
    <Select value={activeId} onValueChange={onSelect}>
      <SelectTrigger className="h-9 w-full text-sm md:w-[260px]" aria-label="Choose a campaign">
        <FolderOpen className="mr-1.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
        <SelectValue placeholder="Choose a campaign" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_CAMPAIGNS}>All campaigns ({visible.length}) · {totalAll} leads</SelectItem>
        {visible.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            <span className="truncate">{c.name}</span>
            <span className="ml-1.5 text-xs text-muted-foreground">· {formatSearchedAt(c.searchedAt)} · {c.total}</span>
          </SelectItem>
        ))}
        {visible.length === 0 && <div className="px-2 py-1.5 text-xs text-muted-foreground">No campaigns in this period.</div>}
      </SelectContent>
    </Select>
  );

  const dateSelect = (
    <Select value={dateWindow} onValueChange={(v) => onDateWindow(v as DateWindow)}>
      <SelectTrigger className="h-9 w-full text-sm md:w-[150px]" aria-label="Filter campaigns by date">
        <Calendar className="mr-1.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{DATE_WINDOWS.map((w) => <SelectItem key={w.id} value={w.id}>{w.label}</SelectItem>)}</SelectContent>
    </Select>
  );

  const dl = (q: string) => `/api/referral-contacts/campaigns/export?${q}`;
  const download = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-9 w-full gap-1.5 text-xs md:w-auto"><Download className="h-3.5 w-3.5" /> Download <ChevronDown className="h-3 w-3 opacity-60" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs">Spreadsheet (CSV)</DropdownMenuLabel>
        {active && <DropdownMenuItem asChild><a href={dl(`id=${encodeURIComponent(active.id)}`)} download>This campaign · {active.total} leads</a></DropdownMenuItem>}
        {active && <DropdownMenuItem asChild><a href={dl(`id=${encodeURIComponent(active.id)}&verified=1`)} download>This campaign · verified only</a></DropdownMenuItem>}
        <DropdownMenuItem asChild><a href={dl('all=1')} download>All campaigns</a></DropdownMenuItem>
        <DropdownMenuItem asChild><a href={dl('all=1&verified=1')} download>All campaigns · verified only</a></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><a href={`/api/referral-contacts/pool-export${downloadZip ? `?zipCode=${encodeURIComponent(downloadZip)}` : ''}`} download>Area partner list (30-day cache)</a></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const summary = active ? (
    <p className="text-[11px] text-muted-foreground">Searched {formatSearchedAt(active.searchedAt)} · {campaignLocationLabel(active)} · {active.total} leads</p>
  ) : (
    <p className="text-[11px] text-muted-foreground">{visible.length} campaign{visible.length === 1 ? '' : 's'} · {totalAll} leads combined</p>
  );

  return (
    <div className="rounded-xl border bg-card p-3 shadow-sm">
      {/* Desktop / tablet: everything inline */}
      <div className="hidden md:block">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Campaign</span>
          {selector}
          {dateSelect}
          {loadingCampaign && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          <Button type="button" variant="ghost" size="sm" className="h-9 gap-1.5 text-xs" onClick={onManage}><Pencil className="h-3.5 w-3.5" /> Manage</Button>
          <div className="ml-auto">{download}</div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {summary}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">{filters}</div>
      </div>

      {/* Phone: one line + a Filters sheet */}
      <div className="md:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{selector}</div>
          <Button type="button" variant="outline" size="sm" className="h-9 shrink-0 gap-1.5 px-3 text-xs" onClick={() => setSheetOpen(true)}><SlidersHorizontal className="h-3.5 w-3.5" /> Filters</Button>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {summary}
          {loadingCampaign && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        </div>
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
            <SheetHeader className="text-left">
              <SheetTitle>Filters &amp; downloads</SheetTitle>
              <SheetDescription>Narrow the leads shown, or download them as a spreadsheet.</SheetDescription>
            </SheetHeader>
            <div className="mt-4 space-y-4">
              <div className="space-y-1.5"><Label className="text-xs">Campaign</Label>{selector}</div>
              <div className="space-y-1.5"><Label className="text-xs">Searched</Label>{dateSelect}</div>
              <div className="space-y-1.5"><Label className="text-xs">Show</Label><div className="flex flex-wrap items-center gap-2">{filters}</div></div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" className="h-10 gap-1.5 text-xs" onClick={() => { setSheetOpen(false); onManage(); }}><Pencil className="h-3.5 w-3.5" /> Manage campaigns</Button>
                {download}
              </div>
              <Button type="button" className="h-10 w-full" onClick={() => setSheetOpen(false)}>Done</Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}

type ManageProps = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  campaigns: CampaignSummary[];
  activeId: string;
  onOpenCampaign: (id: string) => void;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
};

/** In-app modal listing every saved search with inline rename and delete. */
export function ManageCampaignsDialog({ open, onOpenChange, campaigns, activeId, onOpenCampaign, onRename, onDelete }: ManageProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CampaignSummary | null>(null);
  useEffect(() => { if (!open) { setEditing(null); setConfirmDelete(null); } }, [open]);

  const startEdit = (c: CampaignSummary) => { setEditing(c.id); setDraft(c.name); };
  const commit = async (id: string) => {
    const name = draft.trim();
    if (!name) return;
    setBusy(id);
    const ok = await onRename(id, name);
    setBusy(null);
    if (ok) setEditing(null);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-hidden p-0 sm:w-full">
          <DialogHeader className="px-5 pt-5">
            <DialogTitle>Your campaigns</DialogTitle>
            <DialogDescription>Every search you ran is kept here. Rename a campaign, open it, or delete it.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto px-5 pb-2">
            {campaigns.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No campaigns yet. Run a search and it will be saved here.</p>
            ) : (
              <ul className="divide-y">
                {campaigns.map((c) => {
                  const isEditing = editing === c.id;
                  return (
                    <li key={c.id} className={cn('py-3', c.id === activeId && 'bg-emerald-50/40 dark:bg-emerald-950/10 -mx-2 px-2 rounded-lg')}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void commit(c.id); }}>
                              <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} className="h-9 text-sm" aria-label="Campaign name" onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }} />
                              <Button type="submit" size="sm" className="h-9 shrink-0" disabled={busy === c.id || !draft.trim()}>{busy === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}</Button>
                              <Button type="button" size="sm" variant="ghost" className="h-9 shrink-0 px-2" onClick={() => setEditing(null)} aria-label="Cancel rename"><X className="h-4 w-4" /></Button>
                            </form>
                          ) : (
                            <button type="button" onClick={() => startEdit(c)} className="group flex max-w-full items-center gap-1.5 text-left" title="Rename">
                              <span className="truncate text-sm font-medium">{c.name}</span>
                              <Pencil className="h-3 w-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                              {c.id === activeId && <span className="ml-1 shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">Open</span>}
                            </button>
                          )}
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{formatSearchedAt(c.searchedAt)}</span>
                            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{campaignLocationLabel(c)}</span>
                          </p>
                          <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                            <span><strong className="text-foreground">{c.total}</strong> leads</span>
                            <span>{c.npiCount} NPI</span><span>{c.googleCount} Google</span><span>{c.aiCount} partner types</span>
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {!isEditing && (
                            <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => { onOpenCampaign(c.id); onOpenChange(false); }}>Open</Button>
                          )}
                          <Button type="button" size="sm" variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive" aria-label={`Delete ${c.name}`} onClick={() => setConfirmDelete(c)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <DialogFooter className="border-t px-5 py-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(confirmDelete)} onOpenChange={(o) => { if (!o) setConfirmDelete(null); }}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{confirmDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>This removes the saved search and its {confirmDelete?.total ?? 0} leads from your data bank. Contacts you already added are not affected.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={async () => { const c = confirmDelete; setConfirmDelete(null); if (c) await onDelete(c.id); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
