'use client';

/**
 * Referral pool, three densities — all reading the ONE shared `useReferralPool`
 * hook so the number is identical on the Pipeline strip, the Discover card, the
 * explanatory panel and the dashboard tile.
 *   • ReferralPoolStrip  — one line of context (Pipeline tab)
 *   • ReferralPoolCard   — 3 stats + sentence + action row (above Discover toggle)
 *   • ReferralPoolPanel  — full breakdown + ready-to-use sentences + sources (Sheet)
 *
 * Plan gating is by ACTION, not information: Free sees the real numbers; the
 * actions (insert / find partners / add to site) are Starter+.
 */

import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter,
} from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Users, Stethoscope, Activity, Loader2, MapPin, RefreshCw, Info, ChevronRight, ChevronLeft,
  Copy, Mail, Compass, Lock, Sparkles, ExternalLink, Check,
} from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useReferralPool, poolAreaLabel, type PoolBand, type PoolResponse } from '@/hooks/use-referral-pool';
import { trackEvent } from '@/lib/track-event';

const BAND_STYLES: Record<PoolBand, { bg: string; text: string; ring: string; dot: string }> = {
  strong: { bg: 'bg-emerald-50', text: 'text-emerald-700', ring: 'ring-emerald-200', dot: 'bg-emerald-500' },
  healthy: { bg: 'bg-sky-50', text: 'text-sky-700', ring: 'ring-sky-200', dot: 'bg-sky-500' },
  competitive: { bg: 'bg-amber-50', text: 'text-amber-700', ring: 'ring-amber-200', dot: 'bg-amber-500' },
  'limited-data': { bg: 'bg-slate-50', text: 'text-slate-600', ring: 'ring-slate-200', dot: 'bg-slate-400' },
};

const HONESTY_LINE =
  'Counts are clinicians registered around your ZIP, not a full multi-county area. Practice address can differ from where clinicians see patients.';

function Stat({ icon, value, label, hint }: { icon: React.ReactNode; value: string; label: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center text-center px-2">
      <div className="mb-1 text-slate-400">{icon}</div>
      <div className="text-2xl font-bold text-slate-900 leading-none">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
      {hint && <div className="text-[10px] text-slate-400 mt-0.5">{hint}</div>}
    </div>
  );
}

function CopyBtn({ text, label }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      toast.success('Copied.');
      setTimeout(() => setDone(false), 1600);
    } catch { toast.error('Could not copy.'); }
  }, [text]);
  return (
    <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={copy}>
      {done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />} {label || 'Copy'}
    </Button>
  );
}

/* ------------------------------------------------------------------ Panel */

export function ReferralPoolPanel({
  open, onOpenChange, data, onUseInEmail, onUseOnSite, canAct, isPro,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  data: PoolResponse | null;
  onUseInEmail?: () => void;
  onUseOnSite?: () => void;
  canAct?: boolean;
  isPro?: boolean;
}) {
  const pool = data?.pool;
  const styles = pool ? BAND_STYLES[pool.band] : BAND_STYLES['limited-data'];
  const area = poolAreaLabel(data);
  const sentences: Array<{ key: 'email' | 'note' | 'web'; label: string; text: string | null }> = [
    { key: 'email', label: 'Email', text: pool?.demandSentences.email ?? null },
    { key: 'note', label: 'Handwritten note', text: pool?.demandSentences.note ?? null },
    { key: 'web', label: 'Website', text: pool?.demandSentences.web ?? null },
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" /> Your referral pool
          </SheetTitle>
          <SheetDescription>Around {area}.</SheetDescription>
        </SheetHeader>

        {pool && (
          <Badge className={`${styles.bg} ${styles.text} border-0 mt-2`}>{pool.bandLabel}</Badge>
        )}

        {!pool ? (
          <p className="text-sm text-slate-500 mt-6">{data?.message || 'Could not read your referral pool right now.'}</p>
        ) : (
          <div className="mt-5 space-y-6">
            {/* Section 1 — stats */}
            <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-lg border border-slate-100 py-3">
              <Stat icon={<Users className="h-4 w-4" />} value={pool.therapists.toLocaleString('en-US') + (pool.therapistsCapped ? '+' : '')} label="Therapists" />
              <Stat icon={<Stethoscope className="h-4 w-4" />} value={pool.prescribers.toLocaleString('en-US') + (pool.prescribersCapped ? '+' : '')} label="Psych prescribers" />
              <Stat icon={<Activity className="h-4 w-4" />} value={pool.therapistsPerPrescriber !== null ? `${pool.therapistsPerPrescriber}:1` : '—'} label="Per prescriber" hint={pool.therapistsPerPrescriber === null ? 'Too few to compare' : undefined} />
            </div>

            {/* Section 2 — ready-to-use sentences */}
            <div>
              <h4 className="text-sm font-semibold text-slate-800 mb-2">Ready-to-use sentences</h4>
              <div className="space-y-2">
                {sentences.map((s) => s.text ? (
                  <div key={s.key} className="rounded-lg border border-slate-100 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{s.label}</span>
                      <div className="flex items-center gap-1">
                        <CopyBtn text={s.text} />
                        {s.key === 'email' && canAct && onUseInEmail && (
                          <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => { onUseInEmail(); onOpenChange(false); }}>
                            <Mail className="h-3.5 w-3.5" /> Use
                          </Button>
                        )}
                        {s.key === 'web' && canAct && onUseOnSite && (
                          <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => { onUseOnSite(); onOpenChange(false); }}>
                            <Sparkles className="h-3.5 w-3.5" /> Use
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{s.text}</p>
                  </div>
                ) : null)}
              </div>
            </div>

            {/* Section 3 — how calculated */}
            <div>
              <h4 className="text-sm font-semibold text-slate-800 mb-2">How this is calculated</h4>
              <ul className="text-xs text-slate-500 space-y-1.5 list-disc pl-4">
                <li>Therapists per prescriber = therapists ÷ psychiatric prescribers registered around your ZIP.</li>
                <li>The ratio is hidden when fewer than 3 prescribers are nearby — too few to compare.</li>
                <li>{HONESTY_LINE}</li>
                <li>Sources: {pool.sources.join(' · ')}.</li>
              </ul>
            </div>
          </div>
        )}

        {isPro && (
          <SheetFooter className="mt-6">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/market-intelligence">Explore other areas in Market Intelligence <ExternalLink className="h-3.5 w-3.5" /></Link>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------------------------------------------- Strip */

export function ReferralPoolStrip({ onFindPartners }: { onFindPartners?: () => void }) {
  const { data, loading } = useReferralPool();
  const [panel, setPanel] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try { return localStorage.getItem('rp_strip_collapsed') === '1'; } catch { return false; }
  });
  const toggle = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem('rp_strip_collapsed', n ? '1' : '0'); } catch {} return n; });

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading your referral pool…
      </div>
    );
  }
  if (data?.error === 'no_zip') {
    return (
      <Link href="/settings?tab=practice" className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-50">
        <MapPin className="h-4 w-4" /> Add your ZIP to see your referral pool <ChevronRight className="h-3.5 w-3.5 ml-auto" />
      </Link>
    );
  }
  if (!data?.ok || !data.pool) return null;

  const pool = data.pool;
  const styles = BAND_STYLES[pool.band];
  const area = poolAreaLabel(data);
  const ratioText = pool.therapistsPerPrescriber !== null
    ? `${pool.therapistsPerPrescriber} therapists per psych prescriber`
    : (pool.mentalDistressPct !== null ? `${Math.round(pool.mentalDistressPct * 10) / 10}% of adults nearby report frequent distress` : 'Too few prescribers nearby to compare');

  const openPanel = () => { setPanel(true); trackEvent('feature_use', 'referral_pool_viewed', { surface: 'pipeline_strip' }); };

  if (collapsed) {
    return (
      <>
        <button onClick={toggle} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1 ${styles.ring} ${styles.bg} ${styles.text}`} title="Show referral pool">
          <span className={`h-2 w-2 rounded-full ${styles.dot}`} /> {pool.bandLabel} <ChevronRight className="h-3 w-3" />
        </button>
        <ReferralPoolPanel open={panel} onOpenChange={setPanel} data={data} />
      </>
    );
  }

  return (
    <>
      <div className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ${styles.ring} ${styles.bg}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${styles.dot}`} />
        <p className={`text-sm font-medium ${styles.text} flex-1 min-w-0 truncate`}>
          {pool.bandLabel} around {area} · <span className="font-normal">{ratioText}</span>
        </p>
        <button onClick={openPanel} className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap">See why</button>
        {onFindPartners && (
          <button onClick={onFindPartners} className="text-xs font-medium text-[#1c6d41] hover:text-[#23864f] whitespace-nowrap">Find partners</button>
        )}
        <button onClick={toggle} className="text-slate-400 hover:text-slate-600" title="Collapse"><ChevronLeft className="h-3.5 w-3.5" /></button>
      </div>
      <ReferralPoolPanel open={panel} onOpenChange={setPanel} data={data} />
    </>
  );
}

/* -------------------------------------------------------------------- Card */

export function ReferralPoolCard({
  canAct = true, isPro = false, onFindPartners, onUseInEmail,
}: {
  canAct?: boolean;
  isPro?: boolean;
  onFindPartners?: () => void;
  onUseInEmail?: () => void;
}) {
  const { data, loading, reload } = useReferralPool();
  const [panel, setPanel] = useState(false);

  if (loading) {
    return (
      <Card className="border-slate-200">
        <CardContent className="py-8 flex items-center justify-center gap-2 text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /><span className="text-sm">Reading your local referral pool…</span>
        </CardContent>
      </Card>
    );
  }

  if (data?.error === 'no_zip') {
    return (
      <Card className="border-slate-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" /> Your referral pool</CardTitle>
          <CardDescription>{data.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild size="sm" variant="outline"><Link href="/settings?tab=practice">Add your ZIP code</Link></Button>
        </CardContent>
      </Card>
    );
  }

  if (!data?.ok || !data.pool) {
    return (
      <Card className="border-slate-200">
        <CardContent className="py-6 flex items-center justify-between gap-3">
          <span className="text-sm text-slate-500">{data?.message || 'Could not read your referral pool right now.'}</span>
          <Button size="sm" variant="ghost" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
        </CardContent>
      </Card>
    );
  }

  const pool = data.pool;
  const styles = BAND_STYLES[pool.band];
  const area = poolAreaLabel(data);
  const demand = pool.demandSentences.web;
  const openPanel = () => { setPanel(true); trackEvent('feature_use', 'referral_pool_viewed', { surface: 'discover_card' }); };

  const renderLockedAction = (label: string) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-400 cursor-not-allowed">
            <Lock className="h-3.5 w-3.5" /> {label}
          </span>
        </TooltipTrigger>
        <TooltipContent>Available on Starter and Pro</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card className={`border ${styles.ring} ring-1`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" /> Your referral pool</CardTitle>
              <CardDescription>Therapists who could send you referrals, around {area}.</CardDescription>
            </div>
            <Badge className={`${styles.bg} ${styles.text} border-0 whitespace-nowrap`}>{pool.bandLabel}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 divide-x divide-slate-100">
            <Stat icon={<Users className="h-4 w-4" />} value={pool.therapists.toLocaleString('en-US') + (pool.therapistsCapped ? '+' : '')} label="Therapists nearby" />
            <Stat icon={<Stethoscope className="h-4 w-4" />} value={pool.prescribers.toLocaleString('en-US') + (pool.prescribersCapped ? '+' : '')} label="Psych prescribers" />
            <Stat icon={<Activity className="h-4 w-4" />} value={pool.therapistsPerPrescriber !== null ? `${pool.therapistsPerPrescriber}:1` : '—'} label="Therapists per prescriber" hint={pool.therapistsPerPrescriber === null ? 'Too few prescribers to compare' : undefined} />
          </div>

          {demand && <p className="text-sm text-slate-600 bg-slate-50 rounded-md px-3 py-2">{demand}</p>}

          {/* action row */}
          <div className="flex flex-wrap items-center gap-2">
            {canAct ? (
              <>
                {onFindPartners && <Button size="sm" className="gap-1.5" onClick={onFindPartners}><Compass className="h-3.5 w-3.5" /> Find referral partners</Button>}
                {onUseInEmail && <Button size="sm" variant="outline" className="gap-1.5" onClick={onUseInEmail}><Mail className="h-3.5 w-3.5" /> Use this stat in an email</Button>}
                {demand && <CopyBtn text={pool.demandSentences.email || demand} label="Copy stat" />}
              </>
            ) : (
              <>
                {renderLockedAction('Find referral partners')}
                {renderLockedAction('Use this stat in an email')}
              </>
            )}
            <button onClick={openPanel} className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-800 underline-offset-2 hover:underline">How this is calculated</button>
          </div>

          <div className="flex items-start gap-1.5 text-[11px] text-slate-400">
            <Info className="h-3 w-3 mt-0.5 shrink-0" />
            <span>Based on providers registered around your ZIP (not a full multi-county catchment). Sources: {pool.sources.join(' · ')}.</span>
          </div>
        </CardContent>
      </Card>
      <ReferralPoolPanel open={panel} onOpenChange={setPanel} data={data} canAct={canAct} isPro={isPro} onUseInEmail={canAct ? onUseInEmail : undefined} />
    </motion.div>
  );
}
