'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, AlertTriangle, Loader2, Monitor, Smartphone, Sparkles, Undo2, RefreshCw, ExternalLink } from 'lucide-react';
import type { SiteDocument } from '@/lib/site/schema';
import type { LintResult } from '@/lib/site/lint';
import { ATELIER_PALETTES } from '@/lib/site/atelier';
import { useMobileScreen } from '@/hooks/use-mobile-screen';

type Palette = 'linen' | 'slate' | 'moss';

interface StudioState {
  slug: string | null;
  published: boolean;
  siteVersion: number;
  hasDraft: boolean;
  hasPublishedV2: boolean;
  draft: SiteDocument | null;
  lint: LintResult | null;
  missing: string[];
  facts: { practiceName: string; providerName: string; city: string; specialties: string[]; testimonials: number } | null;
  editIntents: string[];
}

const INTENT_LABELS: Record<string, string> = {
  tighten: 'Tighten',
  warmer: 'Warmer',
  plainer: 'Plainer language',
  shorter: 'Shorter',
  clinical: 'More clinical',
  insurance: 'Add insurance line',
};

const MISSING_LABELS: Record<string, string> = {
  practiceName: 'Practice name',
  providerName: 'Your name',
  specialties: 'At least one specialty',
  location: 'A city or licensed state',
  contact: 'A phone, email or booking link',
};

export function WebsitePremiumStudio() {
  const [state, setState] = useState<StudioState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [palette, setPalette] = useState<Palette>('linen');
  const [soundsLikeYou, setSoundsLikeYou] = useState('');
  const [idealPatient, setIdealPatient] = useState('');
  const [differentiator, setDifferentiator] = useState('');
  const [includeReferring, setIncludeReferring] = useState(false);
  const [pageSlug, setPageSlug] = useState('');
  const [mobile, setMobile] = useState(false);
  const isMobileScreen = useMobileScreen();
  const showMobile = isMobileScreen || mobile;
  const [previewKey, setPreviewKey] = useState(0);
  const [sectionIndex, setSectionIndex] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/site-v2', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load your site');
      const data = (await res.json()) as StudioState;
      setState(data);
      if (data.draft?.design?.palette) setPalette(data.draft.design.palette);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load your site');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const call = useCallback(
    async (body: Record<string, unknown>, label: string) => {
      setBusy(label);
      try {
        const res = await fetch('/api/site-v2', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data?.message || data?.error || 'Something went wrong';
          if (data?.missing?.length) {
            toast.error(`${msg} Missing: ${data.missing.map((m: string) => MISSING_LABELS[m] || m).join(', ')}.`);
          } else if (data?.lint) {
            toast.error(msg);
            setState((prev) => (prev ? { ...prev, lint: data.lint } : prev));
          } else {
            toast.error(msg);
          }
          return null;
        }
        return data;
      } catch (err: any) {
        toast.error(err?.message || 'Network error');
        return null;
      } finally {
        setBusy(null);
      }
    },
    []
  );

  const generate = async () => {
    const data = await call(
      { mode: 'generate', answers: { palette, soundsLikeYou, idealPatient, differentiator, includeReferringProviders: includeReferring } },
      'generate'
    );
    if (data?.ok) {
      toast.success(`Draft written — ${data.draft.pages.length} pages, quality score ${data.lint.score}/100`);
      setPageSlug('');
      setSectionIndex(null);
      await load();
      setPreviewKey((k) => k + 1);
    }
  };

  const revise = async (intent: string) => {
    if (sectionIndex == null) return;
    const data = await call({ mode: 'revise', pageSlug, sectionIndex, intent }, `revise-${intent}`);
    if (data?.ok) {
      toast.success('Section rewritten');
      setState((prev) => (prev ? { ...prev, draft: data.draft, lint: data.lint } : prev));
      setPreviewKey((k) => k + 1);
    }
  };

  const publish = async () => {
    const data = await call({ mode: 'publish' }, 'publish');
    if (data?.ok) {
      toast.success('Your premium site is live');
      await load();
    }
  };

  const revert = async () => {
    const data = await call({ mode: 'revert' }, 'revert');
    if (data?.ok) {
      toast.success('Switched back to your classic site. Your premium draft is kept.');
      await load();
    }
  };

  const draft = state?.draft ?? null;
  const currentPage = useMemo(() => draft?.pages.find((p) => p.slug === pageSlug) ?? draft?.pages[0] ?? null, [draft, pageSlug]);
  const lint = state?.lint ?? null;
  const canPublish = Boolean(draft && lint?.ok);
  const liveIsV2 = state?.siteVersion === 2 && state?.published;
  const previewSrc = `/site-preview${pageSlug ? `/${pageSlug}` : ''}?k=${previewKey}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link href="/website-builder"><ArrowLeft className="mr-1 h-4 w-4" /> Back to website builder</Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Premium site <Badge variant="secondary" className="ml-2 align-middle">Beta</Badge></h1>
          <p className="text-sm text-muted-foreground">A multi-page site written only from your profile facts, checked for clinical-marketing rules before it can go live.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {liveIsV2 && state?.slug && (
            <Button asChild variant="outline" size="sm"><a href={`/practice/${state.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" /> View live</a></Button>
          )}
          {liveIsV2 && (
            <Button variant="outline" size="sm" onClick={revert} disabled={busy !== null}><Undo2 className="mr-1 h-4 w-4" /> Use classic site</Button>
          )}
          <Button size="sm" onClick={publish} disabled={!canPublish || busy !== null}>
            {busy === 'publish' ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1 h-4 w-4" />}
            {liveIsV2 ? 'Publish changes' : 'Publish premium site'}
          </Button>
        </div>
      </div>

      {loading && !state ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : null}

      {state && state.missing.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Before we can write your site, add: {state.missing.map((m) => MISSING_LABELS[m] || m).join(', ')}.</span>
          <Button asChild size="sm" variant="outline"><Link href="/practice-info">Complete profile</Link></Button>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">{draft ? 'Write again' : 'Write my site'}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Palette</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(ATELIER_PALETTES) as Palette[]).map((id) => {
                    const p = ATELIER_PALETTES[id];
                    const active = palette === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPalette(id)}
                        aria-pressed={active}
                        className={`rounded-lg border p-2 text-left text-xs transition ${active ? 'border-primary ring-2 ring-primary/30' : 'hover:border-foreground/30'}`}
                        style={{ background: p.bg, color: p.ink }}
                      >
                        <span className="mb-1 block h-4 w-full rounded" style={{ background: p.accent }} />
                        <span className="font-medium">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sly">Sounds like you <span className="text-muted-foreground">(optional)</span></Label>
                <Textarea id="sly" rows={3} value={soundsLikeYou} onChange={(e) => setSoundsLikeYou(e.target.value)} placeholder="Two or three sentences in your own words, or paste a bio. We match your tone — we never add facts." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ideal">Who you most want to help <span className="text-muted-foreground">(optional)</span></Label>
                <Textarea id="ideal" rows={2} value={idealPatient} onChange={(e) => setIdealPatient(e.target.value)} placeholder="e.g. Adults juggling work and anxiety who want a clear plan" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="diff">What makes your care different <span className="text-muted-foreground">(optional)</span></Label>
                <Textarea id="diff" rows={2} value={differentiator} onChange={(e) => setDifferentiator(e.target.value)} placeholder="e.g. Same-week first visits, 60-minute intakes" />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Page for referring providers</p>
                  <p className="text-xs text-muted-foreground">A short page therapists and PCPs can send patients to.</p>
                </div>
                <Switch checked={includeReferring} onCheckedChange={setIncludeReferring} aria-label="Include a referring providers page" />
              </div>
              <Button className="w-full" onClick={generate} disabled={busy !== null || (state?.missing.length ?? 0) > 0}>
                {busy === 'generate' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                {busy === 'generate' ? 'Writing (about a minute)…' : draft ? 'Write a fresh draft' : 'Write my site'}
              </Button>
              {draft && <p className="text-xs text-muted-foreground">Writing again replaces the current draft. Your live site is unaffected until you publish.</p>}
            </CardContent>
          </Card>

          {lint && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>Quality check</span>
                  <Badge variant={lint.ok ? 'default' : 'destructive'}>{lint.ok ? 'Ready' : `${lint.errors.length} to fix`} · {lint.score}/100</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {lint.errors.length === 0 && lint.warnings.length === 0 && <p className="text-muted-foreground">No issues. Every claim traces back to your profile.</p>}
                {lint.errors.map((f, i) => (
                  <button key={`e${i}`} type="button" onClick={() => { const pg = draft?.pages.find((p) => p.navLabel === f.page || p.slug === f.page); if (pg) setPageSlug(pg.slug); }} className="block w-full rounded-md border border-destructive/30 bg-destructive/5 p-2 text-left">
                    <span className="font-medium text-destructive">{f.rule}</span> <span className="text-muted-foreground">· {f.page}{f.section ? ` · ${f.section}` : ''}</span>
                    <p className="text-xs">{f.message}</p>
                  </button>
                ))}
                {lint.warnings.slice(0, 6).map((f, i) => (
                  <div key={`w${i}`} className="rounded-md border p-2">
                    <span className="font-medium">{f.rule}</span> <span className="text-muted-foreground">· {f.page}{f.section ? ` · ${f.section}` : ''}</span>
                    <p className="text-xs text-muted-foreground">{f.message}</p>
                  </div>
                ))}
                {lint.warnings.length > 6 && <p className="text-xs text-muted-foreground">+{lint.warnings.length - 6} more suggestions</p>}
              </CardContent>
            </Card>
          )}

          {draft && currentPage && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Refine a section</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  {currentPage.sections.map((s, i) => (
                    <button key={i} type="button" onClick={() => setSectionIndex(i)} aria-pressed={sectionIndex === i} className={`rounded-full border px-2.5 py-1 text-xs capitalize ${sectionIndex === i ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                      {s.kind}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(state?.editIntents ?? []).map((intent) => (
                    <Button key={intent} size="sm" variant="outline" disabled={sectionIndex == null || busy !== null} onClick={() => revise(intent)}>
                      {busy === `revise-${intent}` ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
                      {INTENT_LABELS[intent] || intent}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Pick a section, then a change. Rewrites stay inside your facts and are re-checked automatically.</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          {draft ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <nav aria-label="Draft pages" className="flex flex-wrap gap-1.5">
                  {draft.pages.map((p) => (
                    <button key={p.slug || 'home'} type="button" onClick={() => { setPageSlug(p.slug); setSectionIndex(null); }} aria-current={(currentPage?.slug ?? '') === p.slug ? 'page' : undefined} className={`rounded-full border px-3 py-1 text-xs ${(currentPage?.slug ?? '') === p.slug ? 'bg-foreground text-background' : 'hover:bg-muted'}`}>
                      {p.kind === 'home' ? 'Home' : p.navLabel}
                    </button>
                  ))}
                </nav>
                <div className="flex items-center gap-1 rounded-lg border p-1">
                  {!isMobileScreen && (
                    <>
                      <Button aria-label="Desktop preview" variant={!mobile ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setMobile(false)}><Monitor className="h-3.5 w-3.5" /></Button>
                      <Button aria-label="Mobile preview" variant={mobile ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => setMobile(true)}><Smartphone className="h-3.5 w-3.5" /></Button>
                    </>
                  )}
                  <Button aria-label="Reload preview" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPreviewKey((k) => k + 1)}><RefreshCw className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              <div className={`overflow-hidden rounded-xl border bg-muted/40 ${showMobile ? 'mx-auto w-[390px] max-w-full' : 'w-full'}`}>
                <iframe key={`${previewSrc}`} src={previewSrc} title={showMobile ? 'Mobile preview of your premium site' : 'Desktop preview of your premium site'} className="h-[78dvh] min-h-[480px] w-full border-0 bg-white" />
              </div>
              <p className="text-xs text-muted-foreground">{currentPage?.seoTitle} — {currentPage?.seoDescription}</p>
            </>
          ) : (
            <Card className="flex min-h-[420px] items-center justify-center">
              <CardContent className="max-w-md py-10 text-center text-sm text-muted-foreground">
                <Sparkles className="mx-auto mb-3 h-6 w-6" />
                <p className="font-medium text-foreground">Your premium site preview appears here.</p>
                <p className="mt-1">Pick a palette, add a few words in your own voice, and press “Write my site”. It takes about a minute and writes a home, about, service and contact pages from your profile.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
