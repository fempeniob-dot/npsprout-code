'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface WebsiteSuggestion {
  changes: Record<string, any>;
  before: Record<string, any>;
  summary: string;
  notes?: string;
  instruction?: string;
  warnings?: string[];
  // When set, applying this suggestion stamps the profile baseline so the
  // "update from my Practice Information" nudge clears. Used by the deterministic sync.
  syncSignature?: string;
  // Marks a profile-sync suggestion so Retry re-runs the sync, not the AI writer.
  kind?: 'sync' | 'ai' | 'edit';
}
const labels: Record<string, string> = { heroTitle: 'Introduction headline', heroSubtitle: 'Introduction text', aboutContent: 'About you', servicesContent: 'Services', faqItems: 'Common questions', ctaLabel: 'Appointment button', enabledSections: 'Visible sections', primaryColor: 'Brand color', contactPhone: 'Phone', contactEmail: 'Email', bookingUrl: 'Appointment link', tone: 'Tone', sectionVariants: 'Section layouts', fontPairing: 'Fonts', sectionStyles: 'Section backgrounds' };
const display = (value: any): string => value == null || value === '' ? '(empty)' : typeof value === 'string' ? value : JSON.stringify(value, null, 2);

export function WebsiteAiReview({ suggestion, onApply, onDismiss, onRetry }: { suggestion: WebsiteSuggestion | null; onApply: () => void; onDismiss: () => void; onRetry: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => { setConfirmed(false); }, [suggestion]);
  return <Dialog open={!!suggestion} onOpenChange={open => { if (!open) onDismiss(); }}>
    <DialogContent className="max-w-3xl max-h-[85dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Review your AI suggestion</DialogTitle><DialogDescription>Nothing has changed yet. Check the facts and wording before applying to your draft.</DialogDescription></DialogHeader>
      <p className="text-sm font-medium">{suggestion?.summary}</p>
      {suggestion?.notes && <p className="text-sm text-muted-foreground">{suggestion.notes}</p>}
      {!!suggestion?.warnings?.length && <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">Confirm these facts</p><ul className="mt-2 list-disc pl-5">{Array.from(new Set(suggestion.warnings)).map(warning => <li key={warning}>{warning}</li>)}</ul><label className="mt-3 flex gap-2"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />I have checked these claims against my practice information.</label></div>}
      <div className="space-y-4">{Object.entries(suggestion?.changes || {}).map(([key, value]) => <section key={key}>
        <h3 className="mb-2 text-sm font-semibold">{labels[key] || key}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-muted p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide">Current</p><p className="whitespace-pre-wrap break-words text-sm">{display(suggestion?.before[key])}</p></div>
          <div className="rounded-xl border border-primary/30 bg-background p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide">Suggested</p><p className="whitespace-pre-wrap break-words text-sm">{display(value)}</p></div>
        </div>
      </section>)}</div>
      <div className="sticky bottom-0 flex justify-end gap-2 bg-background pt-4"><Button variant="ghost" onClick={onRetry}>Try again</Button><Button variant="outline" onClick={onDismiss}>Keep original</Button><Button disabled={!!suggestion?.warnings?.length && !confirmed} onClick={onApply}>Apply to draft</Button></div>
    </DialogContent>
  </Dialog>;
}
