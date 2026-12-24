'use client';

/**
 * Publish bar — the single calm header above the website canvas.
 *
 * Answers "Where am I, what's left, and what happens next?" in two rows:
 * status + the one Publish action, then chips for ONLY the outstanding items
 * (each jumps to its fix). Full checklist, quality checks and help sit in one
 * collapsed panel. Checklist rules come from the practice-type playbook.
 */

import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  CheckCircle2, Circle, Rocket, ExternalLink, Sparkles, Loader2, MoreHorizontal, Plus,
  ChevronDown, AlertCircle, Save, RotateCcw, LayoutTemplate, HelpCircle, GitCompareArrows, Undo2, Building2,
} from 'lucide-react';
import { getPlaybook, type ChecklistRule, type PracticeTypeId } from '@/lib/website-copy-playbook';
import { cn } from '@/lib/utils';
import { websiteChecks } from '@/lib/website-experience';
import { WebsiteSafetyChecks } from '@/components/website-safety-checks';
import { GuideMeButton } from '@/components/coach-tour';
import { MasteryBar } from '@/components/mastery-bar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { changesList, type FieldChange } from '@/lib/website-site-ops';
import { sectionName } from '@/lib/website-editor-targets';

export interface LaunchReviewForm {
  slug: string;
  heroTitle: string;
  heroSubtitle: string;
  aboutContent: string;
  servicesContent: string;
  contactEmail: string;
  contactPhone: string;
  bookingUrl: string;
  providerPhotoUrl?: string | null;
  enabledSections: string[];
  [k: string]: any;
}

interface Props {
  canUseAi?: boolean;
  form: LaunchReviewForm;
  settings: any;
  practiceType?: PracticeTypeId;
  published: boolean;
  isDirty: boolean;
  saving: boolean;
  publishing: boolean;
  rewriting: boolean;
  onPublish: () => void;
  onSave: () => void;
  onRewrite: () => void;
  onScrollTo: (sectionId: string) => void;
  onToggleTemplates: () => void;
  onStartOver: () => void;
  /** Last published content snapshot (null until first publish). */
  publishedSnapshot?: Record<string, any> | null;
  /** Put one field back to its published value. */
  onRevertField?: (key: string) => void;
  /** Extra links shown in the banner (verified website link). */
  bannerExtra?: React.ReactNode;
  /** Compact Brand Kit row rendered as the last line of the bar. */
  brandKit?: React.ReactNode;
  /** Hide the Row-1 banner (title + Publish cluster); the toolbar owns those now. */
  hideHeader?: boolean;
}

const asText = (v: any): string => {
  if (v == null || v === '') return '—';
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.every(x => typeof x === 'string')) return v.map(x => sectionName(x)).join(' → ');
  if (Array.isArray(v)) return v.map(x => (x && typeof x === 'object') ? Object.values(x).filter(y => typeof y === 'string').join(' — ') : String(x)).join('\n');
  if (typeof v === 'object') return Object.entries(v).map(([k, val]) => `${k}: ${typeof val === 'object' ? JSON.stringify(val) : String(val)}`).join('\n');
  return String(v);
};

function CompareText({ text, label }: { text: string; label: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const excerpt = text.split('\n').slice(0, 6).join('\n').slice(0, 220);
  const isLong = excerpt.length < text.length;
  return <div className="min-w-0">
    <p id={id} className="whitespace-pre-wrap break-words text-xs [overflow-wrap:anywhere]">{expanded || !isLong ? text : excerpt}</p>
    {isLong && <button type="button" aria-expanded={expanded} aria-controls={id} aria-label={`${expanded ? 'Show less' : 'Show full text'}: ${label}`} onClick={() => setExpanded(value => !value)} className="mt-2 inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-xs font-medium text-[#1c6d41] hover:bg-[#23864f]/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-indigo-200">
      {!expanded && <span aria-hidden="true">…</span>}
      <ChevronDown className={cn('h-3.5 w-3.5', expanded && 'rotate-180')} />
      {expanded ? 'Show less' : 'Show full text'}
    </button>}
  </div>;
}

function evaluateRule(rule: ChecklistRule, form: LaunchReviewForm, settings: any): boolean {
  const user = settings?.user;
  const profile = user?.practiceProfile;
  switch (rule.id) {
    case 'name':
      return !!(user?.name || user?.firstName || profile?.practiceName);
    case 'hero':
      return (form.heroTitle || '').trim().length >= 8;
    case 'about':
      return (form.aboutContent || '').trim().length >= 80;
    case 'services':
      return (form.servicesContent || '').split('\n').map(l => l.trim()).filter(Boolean).length >= 1;
    case 'contact':
      return !!((form.contactEmail || '').trim() || (form.contactPhone || '').trim());
    case 'photo':
      return !!form.providerPhotoUrl;
    case 'insurance':
      return Array.isArray(profile?.insurances) && profile.insurances.length > 0;
    case 'booking':
      return !!(form.bookingUrl || '').trim();
    default:
      return false;
  }
}

/** Shared readiness rule (header Publish + the sticky toolbar Publish use the same gate). */
export function evaluateLaunchReadiness(form: LaunchReviewForm, settings: any, practiceType: PracticeTypeId = 'pmhnp') {
  const items = getPlaybook(practiceType).checklist.map(rule => ({ rule, done: evaluateRule(rule, form, settings) }));
  const required = items.filter(i => i.rule.required);
  const requiredDone = required.filter(i => i.done).length;
  const safetyIssues = websiteChecks(form, settings?.user?.practiceProfile);
  const blockingIssues = safetyIssues.filter(issue => issue.severity === 'error');
  return {
    items, required, requiredDone, safetyIssues, blockingIssues,
    requiredLeft: required.length - requiredDone,
    readyToPublish: requiredDone === required.length && !blockingIssues.length,
  };
}

type Panel = 'details' | 'checks' | 'how' | 'brandkit' | null;

const chip = 'inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40 disabled:opacity-60 sm:min-h-8';
const chipTone = {
  required: 'bg-[#23864f]/[0.08] text-[#1c6d41] ring-1 ring-[#23864f]/25 hover:bg-[#23864f]/[0.14] dark:text-[#a7dfc1]',
  optional: 'bg-white text-foreground ring-1 ring-border hover:bg-muted dark:bg-white/5',
  warn: 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-100 dark:ring-amber-500/30',
  error: 'bg-red-50 text-red-800 ring-1 ring-red-200 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/30',
};

export function WebsiteLaunchReview({
  canUseAi = false, form, settings, practiceType = 'pmhnp', published, isDirty, saving, publishing, rewriting,
  onPublish, onSave, onRewrite, onScrollTo, onToggleTemplates, onStartOver, publishedSnapshot = null, onRevertField, bannerExtra, brandKit, hideHeader = false,
}: Props) {
  const [compareOpen, setCompareOpen] = useState(false);
  const diff: FieldChange[] = useMemo(() => (published && publishedSnapshot ? changesList(form, publishedSnapshot) : []), [published, publishedSnapshot, form]);

  const { items, required, requiredDone, requiredLeft, safetyIssues, blockingIssues, readyToPublish } = useMemo(
    () => evaluateLaunchReadiness(form, settings, practiceType),
    [form, settings, practiceType],
  );
  // One panel at a time; blocking problems open the checks so nothing hides a hard stop.
  const [panel, setPanel] = useState<Panel>(blockingIssues.length ? 'checks' : null);
  const togglePanel = (next: Exclude<Panel, null>) => setPanel(cur => (cur === next ? null : next));
  const outstanding = items.filter(i => !i.done).sort((a, b) => Number(b.rule.required) - Number(a.rule.required));
  const allDone = items.length - outstanding.length;
  const copySource: string | null = settings?.copySource ?? null;
  const showStarter = canUseAi && copySource !== 'ai';
  const nothingLeft = !outstanding.length && !safetyIssues.length && !showStarter;

  const title = published ? 'Your website is live' : readyToPublish ? 'Your website is ready to publish' : 'Your website is almost ready';
  const subtitle = published
    ? (isDirty ? 'You have edits visitors can’t see yet. Publish when you’re ready.' : 'Click any text on the page below to edit it. Publish to push changes live.')
    : readyToPublish
      ? 'Essentials are in place. Preview the page, then publish.'
      : requiredLeft > 0
        ? `Finish ${requiredLeft === 1 ? 'the highlighted item' : `the ${requiredLeft} highlighted items`} to publish. Your draft saves as you work.`
        : 'Fix the flagged issue to publish. Your draft saves as you work.';
  const publishBlockedReason = blockingIssues.length ? 'Fix the flagged issue first' : !published && !readyToPublish ? 'Finish the highlighted essentials first' : undefined;

  return (
    <div className="rounded-2xl border bg-white shadow-sm dark:bg-card" data-testid="website-publish-bar">
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><GitCompareArrows className="w-4 h-4 text-[#23864f]" /> What will change when you publish</DialogTitle>
            <DialogDescription>{diff.length ? `${diff.length} field${diff.length > 1 ? 's' : ''} differ from the live site. Revert any one of them to its published value.` : 'Your draft matches what is published.'}</DialogDescription>
          </DialogHeader>
          <ul className="space-y-3">
            {diff.map(ch => {
              const before = asText(ch.before);
              const after = asText(ch.after) || '—';
              return (
              <li key={ch.key} className="rounded-xl border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold capitalize">{ch.label}</p>
                  {onRevertField && (
                    <Button size="sm" variant="ghost" className="min-h-11 gap-1.5 sm:min-h-9" onClick={() => onRevertField(ch.key)}>
                      <Undo2 className="w-3.5 h-3.5" /> Revert this field
                    </Button>
                  )}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div className="min-w-0 rounded-lg bg-muted/50 p-2.5"><p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Published</p><CompareText text={before} label={`Published ${ch.label}`} /></div>
                  <div className="min-w-0 rounded-lg border border-[#23864f]/20 bg-[#23864f]/[0.05] p-2.5"><p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-[#23864f]">Draft</p><CompareText text={after} label={`Draft ${ch.label}`} /></div>
                </div>
              </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
      <div className="p-4 sm:p-5">
        {/* Row 1 — where am I + the one primary action. Hidden when the toolbar owns Publish + overflow. */}
        {!hideHeader && <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">{title}</h1>
              {published ? (
                isDirty ? (
                  <Badge variant="secondary" className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    <Rocket className="w-3 h-3 mr-1" /> Ready to publish
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> Live
                  </Badge>
                )
              ) : readyToPublish ? (
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Ready
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            {(form.slug || bannerExtra) && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {form.slug && <span className="max-w-full truncate rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">/practice/{form.slug}</span>}
                {bannerExtra}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">
            {published && form.slug ? (
              <a href={`/practice/${form.slug}`} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="gap-1.5 h-10 sm:h-9">
                  <ExternalLink className="w-3.5 h-3.5" /> View live site
                </Button>
              </a>
            ) : null}
            <Button
              size="sm"
              data-coach="wb-publish"
              className="gap-1.5 h-10 flex-1 px-5 sm:h-9 sm:flex-none bg-[#23864f] hover:bg-[#1c6d41] text-white shadow-sm"
              onClick={onPublish}
              disabled={publishing || saving}
              title={publishBlockedReason}
            >
              {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              {published ? (isDirty ? 'Publish changes' : 'Republish') : 'Publish'}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-10 w-10 sm:h-9 sm:w-9" aria-label="More options">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {published && publishedSnapshot && isDirty && (
                  <>
                    <DropdownMenuItem onClick={() => setCompareOpen(true)} className="gap-2">
                      <GitCompareArrows className="w-4 h-4" /> Compare with published
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onClick={onSave} disabled={saving} className="gap-2">
                  <Save className="w-4 h-4" /> Save draft now
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onToggleTemplates} className="gap-2">
                  <LayoutTemplate className="w-4 h-4" /> Change template
                </DropdownMenuItem>
                {canUseAi && <DropdownMenuItem onClick={onRewrite} disabled={rewriting} className="gap-2">
                  <Sparkles className="w-4 h-4" /> Rewrite all copy with AI
                </DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onStartOver} className="gap-2 text-muted-foreground">
                  <RotateCcw className="w-4 h-4" /> Start over from the wizard
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>}

        {/* Row 2 — only what is left to finish; each chip jumps straight to the fix */}
        <div className="mt-4 flex flex-col gap-2.5 border-t pt-3 lg:flex-row lg:items-center lg:justify-between" data-testid="website-todo-strip">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', requiredLeft ? 'text-[#1c6d41] dark:text-[#a7dfc1]' : 'text-emerald-700 dark:text-emerald-300')}>
              {requiredLeft ? <Circle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {requiredDone}/{required.length} essentials
            </span>
            <span className="text-xs text-muted-foreground">{nothingLeft ? '· Nothing left to finish' : '· To finish:'}</span>
            {outstanding.map(({ rule }) => (
              <button
                key={rule.id}
                type="button"
                title={rule.why}
                onClick={() => onScrollTo(rule.section)}
                className={cn(chip, rule.required ? chipTone.required : chipTone.optional)}
              >
                {rule.required ? <Circle className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                {rule.label}
                {!rule.required && <span className="font-normal text-muted-foreground">optional</span>}
              </button>
            ))}
            {safetyIssues.length > 0 && (
              <button
                type="button"
                aria-expanded={panel === 'checks'}
                onClick={() => togglePanel('checks')}
                className={cn(chip, blockingIssues.length ? chipTone.error : chipTone.warn)}
              >
                <AlertCircle className="h-3 w-3" />
                {blockingIssues.length ? `${blockingIssues.length} to fix` : `${safetyIssues.length} check${safetyIssues.length > 1 ? 's' : ''} to review`}
                <ChevronDown className={cn('h-3 w-3 transition-transform', panel === 'checks' && 'rotate-180')} />
              </button>
            )}
            {showStarter && (
              <button
                type="button"
                onClick={onRewrite}
                disabled={rewriting}
                title="Ask AI for a suggestion based on your practice details. Review it before applying."
                className={cn(chip, chipTone.required)}
              >
                {rewriting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {rewriting ? 'Writing…' : copySource === 'instant' ? 'Starter copy · Write with AI' : 'Write your copy with AI'}
              </button>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1 text-xs">
            {brandKit && (
              <button type="button" aria-expanded={panel === 'brandkit'} onClick={() => togglePanel('brandkit')} className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-8">
                <Building2 className="h-3.5 w-3.5" /> Brand kit <ChevronDown className={cn('h-3 w-3 transition-transform', panel === 'brandkit' && 'rotate-180')} />
              </button>
            )}
            <button type="button" aria-expanded={panel === 'details'} onClick={() => togglePanel('details')} className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-8">
              {allDone} of {items.length} done <ChevronDown className={cn('h-3 w-3 transition-transform', panel === 'details' && 'rotate-180')} />
            </button>
            <button type="button" aria-expanded={panel === 'how'} onClick={() => togglePanel('how')} className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-muted-foreground hover:bg-muted hover:text-foreground sm:min-h-8">
              <HelpCircle className="h-3.5 w-3.5" /> How editing works
            </button>
            <GuideMeButton tourId="website-publish" label="Guide me" className="min-h-10 h-auto rounded-md border-0 bg-transparent px-2 py-0 text-xs font-medium !text-muted-foreground hover:bg-muted hover:!text-foreground sm:min-h-8" />
          </div>
        </div>

        {/* Row 3 — one detail panel at a time, collapsed by default */}
        {panel && (
          <div className="mt-3 rounded-xl bg-muted/40 p-3 sm:p-4">
            {panel === 'brandkit' && brandKit && <div>{brandKit}</div>}
            {panel === 'checks' && <WebsiteSafetyChecks form={form} profile={settings?.user?.practiceProfile} onSelect={onScrollTo} />}
            {panel === 'details' && (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">{allDone} of {items.length} done</span>
                    <Progress value={(allDone / items.length) * 100} className="h-1.5 w-32" />
                  </div>
                  <MasteryBar feature="website-builder" compact className="sm:w-64" />
                </div>
                <ul className="mt-3 grid gap-1 sm:grid-cols-2">
                  {items.map(({ rule, done }) => (
                    <li key={rule.id}>
                      <button
                        type="button"
                        onClick={() => onScrollTo(rule.section)}
                        className="flex min-h-10 w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-background"
                      >
                        {done
                          ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          : <Circle className={cn('mt-0.5 h-4 w-4 shrink-0', rule.required ? 'text-[#23864f]' : 'text-muted-foreground/60')} />}
                        <span className="min-w-0">
                          <span className={cn('block text-sm', done ? 'text-muted-foreground' : 'font-medium')}>
                            {rule.label}
                            {!rule.required && !done && <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">optional</span>}
                          </span>
                          {!done && <span className="block text-xs text-muted-foreground">{rule.why}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {panel === 'how' && (
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                <li>Click any headline, paragraph or list on the page below to edit it in place. Edits save automatically.</li>
                <li>Hover a section for its toolbar: move it, hide it, switch its layout, or ask AI to rewrite just that section.</li>
                <li>Publish when the essentials are checked. Your site lives at your practice link and you can update it any time.</li>
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
