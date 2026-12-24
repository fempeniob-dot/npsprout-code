'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp, Loader2, ArrowUp, ArrowDown, Minus, CalendarDays, CheckCircle2,
  FlaskConical, Lightbulb
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const INQUIRY_BUCKETS = ['0', '1-2', '3-5', '6-10', '11-20', '20+'] as const;

function bucketMidpoint(bucket: string): number {
  switch (bucket) {
    case '0': return 0;
    case '1-2': return 1.5;
    case '3-5': return 4;
    case '6-10': return 8;
    case '11-20': return 15;
    case '20+': return 25;
    default: return 0;
  }
}

interface PulseEntry {
  id: string;
  month: string;
  inquiryBucket: string;
  convertedBucket: string | null;
  capturedAt: string;
}

interface ChangeEntry {
  id: string;
  slot: number;
  previousZip: string | null;
  newZip: string;
  changedAt: string;
}

export function InquiryPulse() {
  const [pulses, setPulses] = useState<PulseEntry[]>([]);
  const [changes, setChanges] = useState<ChangeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [aiInsight, setAiInsight] = useState('');
  const [insightLoading, setInsightLoading] = useState(false);
  const [inquiryBucket, setInquiryBucket] = useState('');
  const [convertedBucket, setConvertedBucket] = useState('');

  useEffect(() => {
    // Default to current month
    const now = new Date();
    setSelectedMonth(`${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`);
    
    async function load() {
      try {
        const res = await fetch('/api/inquiry-pulse');
        if (res.ok) {
          const data = await res.json();
          setPulses(data.pulses ?? []);
          setChanges(data.changes ?? []);
        }
      } catch (e) {
        console.error('Failed to load pulse data:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async () => {
    if (!selectedMonth || !inquiryBucket) {
      toast.error('Select a month and inquiry range');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/inquiry-pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: selectedMonth, inquiryBucket, convertedBucket: convertedBucket || null }),
      });
      if (res.ok) {
        toast.success('Inquiry data recorded');
        const refreshRes = await fetch('/api/inquiry-pulse');
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setPulses(data.pulses ?? []);
        }
        setInquiryBucket('');
        setConvertedBucket('');
      } else {
        const err = await res.json();
        toast.error(err.error ?? 'Failed to save');
      }
    } catch (e) {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  // Trend calculation
  const sortedPulses = [...pulses].sort((a, b) => a.month.localeCompare(b.month));
  const lastTwo = sortedPulses.slice(-2);
  let trend: 'up' | 'down' | 'flat' | null = null;
  if (lastTwo.length === 2) {
    const prev = bucketMidpoint(lastTwo[0].inquiryBucket);
    const curr = bucketMidpoint(lastTwo[1].inquiryBucket);
    if (curr > prev) trend = 'up';
    else if (curr < prev) trend = 'down';
    else trend = 'flat';
  }

  // Chart bar heights
  const maxMid = Math.max(...sortedPulses.map(p => bucketMidpoint(p.inquiryBucket)), 1);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" /> Inquiry Pulse
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Track monthly PT inquiries to see how listing area changes affect your practice.
        </p>
      </div>

      {/* Monthly Report Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarDays className="w-4 h-4" /> Monthly Report
          </CardTitle>
          <CardDescription>How many PT inquiries did you receive?</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Month</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">New Inquiries from PT</label>
            <div className="flex flex-wrap gap-1.5">
              {INQUIRY_BUCKETS.map(b => (
                <Button
                  key={b}
                  size="sm"
                  variant={inquiryBucket === b ? 'default' : 'outline'}
                  className="text-xs"
                  onClick={() => setInquiryBucket(b)}
                >
                  {b}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Converted to Patients (optional)</label>
            <div className="flex flex-wrap gap-1.5">
              {INQUIRY_BUCKETS.map(b => (
                <Button
                  key={b}
                  size="sm"
                  variant={convertedBucket === b ? 'default' : 'outline'}
                  className="text-xs"
                  onClick={() => setConvertedBucket(b)}
                >
                  {b}
                </Button>
              ))}
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving || !inquiryBucket}>
            {saving ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Saving...</> : <><CheckCircle2 className="w-4 h-4 mr-1" /> Save Report</>}
          </Button>
        </CardContent>
      </Card>

      {/* Trend Chart */}
      {sortedPulses.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Inquiry Trend</CardTitle>
              {trend && (
                <Badge variant={trend === 'up' ? 'default' : trend === 'down' ? 'destructive' : 'secondary'}
                  className="text-xs"
                >
                  {trend === 'up' && <><ArrowUp className="w-3 h-3 mr-1" /> Increasing</>}
                  {trend === 'down' && <><ArrowDown className="w-3 h-3 mr-1" /> Decreasing</>}
                  {trend === 'flat' && <><Minus className="w-3 h-3 mr-1" /> Stable</>}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-40">
              {sortedPulses.map((p, i) => {
                const height = (bucketMidpoint(p.inquiryBucket) / maxMid) * 100;
                // Check if a listing change happened this month
                const monthChanges = changes.filter(c => {
                  const changeMonth = new Date(c.changedAt).toISOString().slice(0, 7);
                  return changeMonth === p.month;
                });

                return (
                  <div key={p.id} className="flex-1 flex flex-col items-center gap-1">
                    {monthChanges.length > 0 && (
                      <div className="w-2 h-2 rounded-full bg-amber-500" title={`ZIP change: ${monthChanges.map(c => c.newZip).join(', ')}`} />
                    )}
                    <motion.div
                      initial={{ height: 0 }} animate={{ height: `${Math.max(height, 4)}%` }}
                      transition={{ delay: i * 0.05 }}
                      className="w-full rounded-t bg-primary/80 hover:bg-primary transition-colors relative group"
                      style={{ minHeight: 4 }}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-medium opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        {p.inquiryBucket}
                      </div>
                    </motion.div>
                    <span className="text-[9px] text-muted-foreground">
                      {p.month.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
            {changes.length > 0 && (
              <p className="text-[10px] text-muted-foreground mt-3 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> = listing area change that month
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Test & Learn: Correlation Insights */}
      {sortedPulses.length >= 3 && changes.length > 0 && (
        <Card className="border-purple-200 dark:border-purple-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-600" /> Test & Learn Insights
            </CardTitle>
            <CardDescription>See how listing area changes correlated with inquiry trends.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Timeline overlay */}
            <div className="space-y-2">
              {changes.map(c => {
                const changeMonth = new Date(c.changedAt).toISOString().slice(0, 7);
                const changeIdx = sortedPulses.findIndex(p => p.month === changeMonth);
                const before = changeIdx > 0 ? sortedPulses.slice(Math.max(0, changeIdx - 2), changeIdx) : [];
                const after = changeIdx >= 0 ? sortedPulses.slice(changeIdx, changeIdx + 3) : [];
                const avgBefore = before.length > 0 ? before.reduce((s, p) => s + bucketMidpoint(p.inquiryBucket), 0) / before.length : null;
                const avgAfter = after.length > 0 ? after.reduce((s, p) => s + bucketMidpoint(p.inquiryBucket), 0) / after.length : null;
                const delta = avgBefore != null && avgAfter != null ? avgAfter - avgBefore : null;

                return (
                  <div key={c.id} className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        Slot {c.slot}: {c.previousZip || '—'} → {c.newZip}
                      </Badge>
                      <span className="text-muted-foreground">{new Date(c.changedAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', year: 'numeric' })}</span>
                    </div>
                    {delta != null && (
                      <div className="flex items-center gap-1 mt-1">
                        {delta > 0 ? (
                          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 text-[10px]">
                            <ArrowUp className="w-3 h-3 mr-0.5" /> +{delta.toFixed(1)} avg inquiries after
                          </Badge>
                        ) : delta < 0 ? (
                          <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 text-[10px]">
                            <ArrowDown className="w-3 h-3 mr-0.5" /> {delta.toFixed(1)} avg inquiries after
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            <Minus className="w-3 h-3 mr-0.5" /> No change
                          </Badge>
                        )}
                        <span className="text-muted-foreground ml-1">
                          Before: ~{avgBefore?.toFixed(1)} / After: ~{avgAfter?.toFixed(1)}
                        </span>
                      </div>
                    )}
                    {(before.length === 0 || after.length === 0) && (
                      <p className="text-muted-foreground italic">Not enough data around this change for comparison.</p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* AI Insight */}
            {sortedPulses.length >= 3 && (
              <div className="pt-2 border-t">
                {aiInsight ? (
                  <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/30 text-xs text-purple-800 dark:text-purple-300">
                    <div className="flex items-start gap-2">
                      <Lightbulb className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium mb-1">AI Insight</p>
                        <p className="whitespace-pre-line">{aiInsight}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={insightLoading}
                    className="text-xs"
                    onClick={async () => {
                      setInsightLoading(true);
                      try {
                        const res = await fetch('/api/ai-automate', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'test_learn_insight',
                            pulses: sortedPulses.map(p => ({ month: p.month, inquiries: p.inquiryBucket, converted: p.convertedBucket })),
                            changes: changes.map(c => ({ slot: c.slot, from: c.previousZip, to: c.newZip, date: c.changedAt })),
                          }),
                        });
                        if (res.ok) {
                          const data = await res.json();
                          setAiInsight(data.result || data.insight || 'No insight generated.');
                        }
                      } catch (e) {
                        console.error('Insight failed:', e);
                      } finally {
                        setInsightLoading(false);
                      }
                    }}
                  >
                    {insightLoading ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Analyzing...</> : <><Lightbulb className="w-3 h-3 mr-1" /> Generate AI Insight</>}
                  </Button>
                )}
              </div>
            )}

            <p className="text-[10px] text-muted-foreground">
              Correlations are observational — many factors affect inquiries beyond listing areas. Track for 3+ months for meaningful trends.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
