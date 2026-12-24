'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Star, ArrowRight, RefreshCw, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Digest {
  id: string;
  weekStart: string;
  weekEnd: string;
  summary: string;
  highlights: string | null;
  recommendations: string | null;
  metrics: string | null;
  status: string;
}

export function WeeklyDigestCard() {
  const [digest, setDigest] = useState<Digest | null>(null);
  const [generating, setGenerating] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    fetch('/api/digest/weekly', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => setDigest(d.digest ?? null))
      .catch((e) => console.error('weekly digest', e));
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/digest/weekly', { method: 'POST' });
      const data = await res.json();
      if (data.digest) setDigest(data.digest);
    } catch (e) { console.error('weekly digest refresh', e); }
    setGenerating(false);
  };

  const parseJson = (str: string | null): string[] => {
    if (!str) return [];
    try { return JSON.parse(str); } catch { return []; }
  };

  const parseMetrics = (str: string | null): Record<string, number> => {
    if (!str) return {};
    try { return JSON.parse(str); } catch { return {}; }
  };

  if (!digest) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-4 text-center">
          <BookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground mb-2">Your weekly digest is ready to generate</p>
          <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Generate This Week\'s Digest'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const highlights = parseJson(digest.highlights);
  const recommendations = parseJson(digest.recommendations);
  const metrics = parseMetrics(digest.metrics);
  const weekLabel = `${new Date(digest.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} - ${new Date(digest.weekEnd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  const pillars = metrics.websiteViews !== undefined
    ? [
        { label: 'Website', value: `${metrics.websiteActions ?? 0} actions`, sub: `${metrics.websiteViews ?? 0} views` },
        { label: 'Referrals', value: `${metrics.referralsReceived ?? 0} received`, sub: `${metrics.emailsSent ?? 0} emails · ${metrics.emailReplies ?? 0} replies` },
        { label: 'Listings', value: `${metrics.listingsLive ?? 0} went live`, sub: metrics.avgNapScore !== undefined ? `NAP ${metrics.avgNapScore}%` : 'NAP not checked yet' },
      ]
    : null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Weekly Digest
          </CardTitle>
          <Badge variant="secondary" className="text-[10px]">{weekLabel}</Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <p className="text-sm text-foreground leading-relaxed">{digest.summary}</p>
        {pillars && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {pillars.map((p) => (
              <div key={p.label} className="rounded-lg bg-muted/60 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{p.label}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">{p.value}</p>
                <p className="text-xs text-muted-foreground">{p.sub}</p>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="space-y-3 overflow-hidden"
            >
              {highlights.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Highlights</p>
                  <ul className="space-y-1">
                    {highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                        <Star className="w-3 h-3 text-amber-500 mt-0.5 flex-shrink-0" /> {h}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {recommendations.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">This Week&apos;s Focus</p>
                  <ul className="space-y-1">
                    {recommendations.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                        <ArrowRight className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" /> {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {metrics.newContacts !== undefined && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {metrics.growthScore !== undefined && (
                    <>
                      <span className="text-muted-foreground">Growth Score:</span>
                      <span className="font-semibold">
                        {metrics.growthScore}
                        {typeof metrics.growthScoreDelta === 'number' && metrics.growthScoreDelta !== 0 && (
                          <span className={metrics.growthScoreDelta > 0 ? 'text-emerald-600 ml-1' : 'text-amber-600 ml-1'}>
                            {metrics.growthScoreDelta > 0 ? '+' : ''}{metrics.growthScoreDelta}
                          </span>
                        )}
                      </span>
                      <span className="text-muted-foreground">·</span>
                    </>
                  )}
                  <span className="text-muted-foreground">New contacts:</span>
                  <span className="font-semibold">{metrics.newContacts}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">Intros mailed:</span>
                  <span className="font-semibold">{metrics.introsMailed ?? 0}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">Listings live:</span>
                  <span className="font-semibold">{metrics.listingsLive ?? 0}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">Follow-ups due:</span>
                  <span className="font-semibold">{metrics.followUpsDue ?? 0}</span>
                  {metrics.checklistTotal !== undefined && (
                    <>
                      <span className="text-muted-foreground">·</span>
                      <span className="text-muted-foreground">Setup:</span>
                      <span className="font-semibold">{metrics.checklistDone ?? 0}/{metrics.checklistTotal}</span>
                    </>
                  )}
                </div>
              )}

              {metrics.newContacts === undefined && metrics.healthScore !== undefined && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground">Health Score:</span>
                  <span className="font-semibold">{metrics.healthScore ?? 'N/A'}/100</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">Active Days:</span>
                  <span className="font-semibold">{metrics.activeDays ?? 0}/7</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">Points:</span>
                  <span className="font-semibold">{metrics.pointsEarned ?? 0}</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)} className="h-7 text-xs">
            {expanded ? 'Show Less' : 'Show Details'}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleGenerate} disabled={generating} className="h-7 text-xs">
            <RefreshCw className={`w-3 h-3 mr-1 ${generating ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
