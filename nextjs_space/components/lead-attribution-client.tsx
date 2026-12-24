'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Target, Plus, TrendingUp, DollarSign, Users, Trash2,
  Loader2, X, BarChart3, ArrowUpRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';

interface Attribution {
  id: string;
  patientName: string | null;
  channel: string;
  channelDetail: string | null;
  convertedAt: string;
  estimatedValue: number | null;
  notes: string | null;
}

interface ChannelData {
  count: number;
  totalValue: number;
}

const CHANNEL_CONFIG: Record<string, { label: string; color: string; emoji: string }> = {
  referral_partner: { label: 'Referral Partner', color: 'bg-blue-500', emoji: '🤝' },
  psychology_today: { label: 'Psychology Today', color: 'bg-teal-500', emoji: '🧠' },
  google_business: { label: 'Google Business', color: 'bg-emerald-500', emoji: '📍' },
  social_media: { label: 'Social Media', color: 'bg-pink-500', emoji: '📱' },
  website: { label: 'Website', color: 'bg-purple-500', emoji: '🌐' },
  community_group: { label: 'Community Group', color: 'bg-orange-500', emoji: '👥' },
  word_of_mouth: { label: 'Word of Mouth', color: 'bg-amber-500', emoji: '🗣️' },
  insurance_panel: { label: 'Insurance Panel', color: 'bg-sky-500', emoji: '🏥' },
  other: { label: 'Other', color: 'bg-gray-500', emoji: '➕' },
};

export function LeadAttributionClient() {
  const [attributions, setAttributions] = useState<Attribution[]>([]);
  const [byChannel, setByChannel] = useState<Record<string, ChannelData>>({});
  const [monthly, setMonthly] = useState<Record<string, number>>({});
  const [totalPatients, setTotalPatients] = useState(0);
  const [totalValue, setTotalValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [period, setPeriod] = useState('90');

  // Form state
  const [formChannel, setFormChannel] = useState('');
  const [formName, setFormName] = useState('');
  const [formDetail, setFormDetail] = useState('');
  const [formValue, setFormValue] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/lead-attribution?period=${period}`);
      if (res.ok) {
        const data = await res.json();
        setAttributions(data.attributions || []);
        setByChannel(data.byChannel || {});
        setMonthly(data.monthly || {});
        setTotalPatients(data.totalPatients || 0);
        setTotalValue(data.totalValue || 0);
      }
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  }, [period]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const addAttribution = async () => {
    if (!formChannel) { toast.error('Select a channel'); return; }
    setSubmitting(true);
    try {
      const res = await fetch('/api/lead-attribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: formName,
          channel: formChannel,
          channelDetail: formDetail,
          estimatedValue: formValue,
          notes: formNotes,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success('Patient recorded!');
      emitCoachEvent('patient-recorded');
      setShowAdd(false);
      setFormChannel('');
      setFormName('');
      setFormDetail('');
      setFormValue('');
      setFormNotes('');
      fetchData();
    } catch {
      toast.error('Failed to record patient');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteAttribution = async (id: string) => {
    try {
      await fetch('/api/lead-attribution', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      toast.success('Deleted');
      fetchData();
    } catch { toast.error('Failed to delete'); }
  };

  // Calculate top channel
  const sortedChannels = Object.entries(byChannel).sort((a, b) => b[1].count - a[1].count);
  const topChannel = sortedChannels[0];
  const maxCount = topChannel?.[1].count || 1;

  // Monthly trend
  const monthKeys = Object.keys(monthly).sort();

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl mx-auto">
      <CoachTour tourId="lead-attribution-first-patient" />
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Lead Attribution</h1>
          <p className="text-sm text-muted-foreground">Track which channels bring actual patients</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <GuideMeButton tourId="lead-attribution-first-patient" />
          <Button onClick={() => setShowAdd(true)} size="sm" className="min-h-[44px]" data-coach="la-record">
            <Plus className="h-4 w-4 mr-1" /> Record Patient
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="border-none shadow-sm">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-primary" />
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Patients</p>
            </div>
            <p className="text-2xl font-bold">{totalPatients}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-4 w-4 text-green-600" />
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Value</p>
            </div>
            <p className="text-2xl font-bold">${totalValue.toLocaleString('en-US')}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-4 w-4 text-orange-600" />
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Channels</p>
            </div>
            <p className="text-2xl font-bold">{sortedChannels.length}</p>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg Value</p>
            </div>
            <p className="text-2xl font-bold">${totalPatients > 0 ? Math.round(totalValue / totalPatients).toLocaleString('en-US') : 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Period Filter */}
      <div className="flex gap-2">
        {[{ label: '30 Days', value: '30' }, { label: '90 Days', value: '90' }, { label: '6 Months', value: '180' }, { label: '1 Year', value: '365' }].map(p => (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={cn(
              'px-3 py-1.5 text-xs rounded-full border transition-all',
              period === p.value ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/30'
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Channel ROI Breakdown */}
      <Card className="border-none shadow-sm" data-coach="la-performance">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            Channel Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sortedChannels.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No data yet — start recording patients!</p>
          ) : (
            <div className="space-y-3">
              {sortedChannels.map(([channel, data]) => {
                const cfg = CHANNEL_CONFIG[channel] || CHANNEL_CONFIG.other;
                const pct = (data.count / maxCount) * 100;
                return (
                  <div key={channel}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{cfg.emoji}</span>
                        <span className="text-sm font-medium">{cfg.label}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-muted-foreground">{data.count} patient{data.count !== 1 ? 's' : ''}</span>
                        {data.totalValue > 0 && (
                          <span className="font-medium text-green-600">${data.totalValue.toLocaleString('en-US')}</span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all', cfg.color)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Monthly Trend */}
      {monthKeys.length > 1 && (
        <Card className="border-none shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Monthly Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-24">
              {monthKeys.map(key => {
                const count = monthly[key];
                const maxMonthly = Math.max(...Object.values(monthly));
                const height = (count / maxMonthly) * 100;
                return (
                  <div key={key} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-medium">{count}</span>
                    <div className="w-full rounded-t-md bg-primary/20 relative" style={{ height: `${Math.max(height, 8)}%` }}>
                      <div className="absolute inset-0 rounded-t-md bg-primary" style={{ height: `${height}%` }} />
                    </div>
                    <span className="text-[9px] text-muted-foreground">
                      {key.split('-')[1]}/{key.split('-')[0].slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Attributions */}
      <Card className="border-none shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Recent Patients</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : attributions.length === 0 ? (
            <div className="text-center py-8">
              <Target className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No patients recorded yet</p>
              <p className="text-xs text-muted-foreground mt-1">Tap "Record Patient" when you get a new patient</p>
            </div>
          ) : (
            <div className="space-y-2">
              {attributions.slice(0, 20).map(a => {
                const cfg = CHANNEL_CONFIG[a.channel] || CHANNEL_CONFIG.other;
                return (
                  <div key={a.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30 transition-colors group">
                    <span className="text-lg">{cfg.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate">
                          {a.patientName || 'Anonymous Patient'}
                        </p>
                        {a.estimatedValue && a.estimatedValue > 0 && (
                          <span className="text-[10px] font-medium text-green-600">${a.estimatedValue.toLocaleString('en-US')}</span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        {cfg.label}
                        {a.channelDetail && ` · ${a.channelDetail}`}
                        {' · '}
                        {new Date(a.convertedAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteAttribution(a.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Attribution Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4" onClick={() => setShowAdd(false)}>
          <Card className="w-full md:max-w-md rounded-t-2xl md:rounded-2xl max-h-[85vh] overflow-y-auto" data-coach="la-modal" onClick={e => e.stopPropagation()}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Record New Patient</CardTitle>
                <Button variant="ghost" size="icon" className="min-h-[44px] min-w-[44px]" aria-label="Close" onClick={() => setShowAdd(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Track which channel brought this patient to your practice</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-2 block">How did they find you? *</label>
                <div className="grid grid-cols-2 gap-1.5" data-coach="la-channels">
                  {Object.entries(CHANNEL_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      onClick={() => setFormChannel(key)}
                      className={cn(
                        'flex items-center gap-2 p-2 rounded-lg text-xs border transition-all text-left',
                        formChannel === key ? 'border-primary bg-primary/5 font-medium' : 'border-border hover:border-primary/30'
                      )}
                    >
                      <span>{cfg.emoji}</span>
                      <span className="truncate">{cfg.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Patient Identifier (optional)</label>
                <input
                  type="text"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="Initials or reference (e.g. J.S.)"
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Source Detail (optional)</label>
                <input
                  type="text"
                  value={formDetail}
                  onChange={e => setFormDetail(e.target.value)}
                  placeholder="e.g. Dr. Smith, Instagram ad, Google Maps"
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Estimated Annual Value ($)</label>
                <input
                  type="number"
                  value={formValue}
                  onChange={e => setFormValue(e.target.value)}
                  placeholder="e.g. 3000"
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes (optional)</label>
                <textarea
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  rows={2}
                  placeholder="Any additional context..."
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-background resize-none"
                />
              </div>
              <Button onClick={addAttribution} disabled={!formChannel || submitting} className="w-full min-h-[44px]" data-coach="la-save">
                {submitting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Plus className="h-4 w-4 mr-1" />}
                Record Patient
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
