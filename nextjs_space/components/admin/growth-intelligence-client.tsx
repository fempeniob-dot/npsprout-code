'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Activity, AlertTriangle, BarChart3, Brain, CheckCircle2, Clock,
  Database, Eye, Heart, Loader2, RefreshCw, Search, Shield,
  Target, TrendingUp, Users, Zap, XCircle, ChevronLeft, ChevronRight,
  Filter, Bell, BookOpen, Lightbulb, Send, MousePointerClick
} from 'lucide-react';
import { toast } from 'sonner';

// ============================================
// HELPERS
// ============================================

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className={`w-4 h-4 ${color || 'text-muted-foreground'}`} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className={`text-2xl font-bold ${color || ''}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

// ============================================
// TYPES
// ============================================

interface OverviewData {
  totalUsers: number;
  totalEvents7d: number;
  totalErrors7d: number;
  systemHealth: { status: string; checkedAt: string; duration: number; failedCount: number; totalCount: number } | null;
  segmentCounts: { green: number; yellow: number; red: number; unscored: number };
  eventBreakdown: { type: string; count: number }[];
}

interface EventRecord {
  id: string;
  userId: string | null;
  eventType: string;
  eventName: string;
  metadata: string | null;
  page: string | null;
  sessionId: string | null;
  duration: number | null;
  createdAt: string;
  user: { email: string; name: string | null } | null;
}

interface ScoreRecord {
  id: string;
  userId: string;
  overallScore: number;
  recencyScore: number;
  frequencyScore: number;
  breadthScore: number;
  depthScore: number;
  streakScore: number;
  segment: string;
  riskFactors: string | null;
  calculatedAt: string;
  user: { email: string; name: string | null; plan: string; lastActiveAt: string | null; createdAt: string };
}

interface ErrorRecord {
  id: string;
  userId: string | null;
  errorType: string;
  message: string;
  stack: string | null;
  page: string | null;
  metadata: string | null;
  severity: string;
  resolved: boolean;
  createdAt: string;
  user: { email: string } | null;
}

interface HealthRecord {
  id: string;
  checkType: string;
  status: string;
  results: string;
  duration: number;
  failedCount: number;
  totalCount: number;
  createdAt: string;
}

// ============================================
// MAIN COMPONENT
// ============================================

export function GrowthIntelligenceClient() {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [eventsTotal, setEventsTotal] = useState(0);
  const [eventsPage, setEventsPage] = useState(1);
  const [eventFilter, setEventFilter] = useState('');
  const [eventTypes, setEventTypes] = useState<{ type: string; count: number }[]>([]);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [errors, setErrors] = useState<ErrorRecord[]>([]);
  const [errorsTotal, setErrorsTotal] = useState(0);
  const [errorsPage, setErrorsPage] = useState(1);
  const [errorSummary, setErrorSummary] = useState<{ type: string; count: number }[]>([]);
  const [healthChecks, setHealthChecks] = useState<HealthRecord[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [runningHealthCheck, setRunningHealthCheck] = useState(false);
  // Phase 2 & 3 state
  const [nudges, setNudges] = useState<any[]>([]);
  const [nudgeStats, setNudgeStats] = useState<{ totalActive: number; totalClicked: number; totalDismissed: number; typeBreakdown: any[] }>({ totalActive: 0, totalClicked: 0, totalDismissed: 0, typeBreakdown: [] });
  const [digests, setDigests] = useState<any[]>([]);
  const [digestStats, setDigestStats] = useState<{ totalDigests: number; readCount: number; readRate: number }>({ totalDigests: 0, readCount: 0, readRate: 0 });
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [recStats, setRecStats] = useState<{ completionRate: number; typeBreakdown: any[]; statusBreakdown: any[] }>({ completionRate: 0, typeBreakdown: [], statusBreakdown: [] });
  const [generatingDigests, setGeneratingDigests] = useState(false);
  const [generatingRecs, setGeneratingRecs] = useState(false);
  // Activation analytics
  const [activationData, setActivationData] = useState<any>(null);

  const fetchTab = useCallback(async (tab: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab });
      if (tab === 'events') {
        params.set('page', String(eventsPage));
        if (eventFilter) params.set('filter', eventFilter);
      }
      if (tab === 'errors') {
        params.set('page', String(errorsPage));
      }
      const res = await fetch(`/api/admin/growth-intelligence?${params}`);
      const data = await res.json();

      if (tab === 'overview') setOverview(data);
      if (tab === 'events') {
        setEvents(data.events || []);
        setEventsTotal(data.total || 0);
        setEventTypes(data.eventTypes || []);
      }
      if (tab === 'scores') setScores(data.scores || []);
      if (tab === 'errors') {
        setErrors(data.errors || []);
        setErrorsTotal(data.total || 0);
        setErrorSummary(data.errorSummary || []);
      }
      if (tab === 'health') setHealthChecks(data.checks || []);
      if (tab === 'nudges') {
        setNudges(data.nudges || []);
        setNudgeStats({ totalActive: data.totalActive || 0, totalClicked: data.totalClicked || 0, totalDismissed: data.totalDismissed || 0, typeBreakdown: data.typeBreakdown || [] });
      }
      if (tab === 'digests') {
        setDigests(data.digests || []);
        setDigestStats({ totalDigests: data.totalDigests || 0, readCount: data.readCount || 0, readRate: data.readRate || 0 });
      }
      if (tab === 'recommendations') {
        setRecommendations(data.recommendations || []);
        setRecStats({ completionRate: data.completionRate || 0, typeBreakdown: data.typeBreakdown || [], statusBreakdown: data.statusBreakdown || [] });
      }
      if (tab === 'activation') setActivationData(data);
    } catch (e) {
      console.error('Failed to fetch:', e);
    }
    setLoading(false);
  }, [eventsPage, eventFilter, errorsPage]);

  useEffect(() => { fetchTab(activeTab); }, [activeTab, fetchTab]);

  const handleCalculateScores = async () => {
    setCalculating(true);
    try {
      const res = await fetch('/api/admin/growth-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'calculate_scores' }),
      });
      const data = await res.json();
      toast.success(`Calculated scores for ${data.calculated} users`);
      fetchTab('scores');
      fetchTab('overview');
    } catch {
      toast.error('Failed to calculate scores');
    }
    setCalculating(false);
  };

  const handleRunHealthCheck = async () => {
    setRunningHealthCheck(true);
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      toast.success(`Health check: ${data.status} (${data.failedCount}/${data.totalCount} failed)`);
      fetchTab('health');
      fetchTab('overview');
    } catch {
      toast.error('Health check failed');
    }
    setRunningHealthCheck(false);
  };

  const handleResolveError = async (errorId: string) => {
    try {
      await fetch('/api/admin/growth-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resolve_error', errorId }),
      });
      setErrors(prev => prev.map(e => e.id === errorId ? { ...e, resolved: true } : e));
      toast.success('Error marked as resolved');
    } catch {
      toast.error('Failed to resolve error');
    }
  };

  const statusColor = (s: string) => s === 'healthy' ? 'text-green-600 bg-green-50' : s === 'degraded' ? 'text-amber-600 bg-amber-50' : 'text-red-600 bg-red-50';
  const segmentColor = (s: string) => s === 'green' ? 'bg-green-500' : s === 'yellow' ? 'bg-yellow-500' : 'bg-red-500';
  const severityBadge = (s: string) => s === 'critical' ? 'bg-red-100 text-red-700' : s === 'error' ? 'bg-orange-100 text-orange-700' : 'bg-yellow-100 text-yellow-700';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Growth Intelligence</h1>
          <p className="text-muted-foreground mt-1">Events, health scores, smart nudges, AI digests, adaptive learning, and system health</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={handleRunHealthCheck} disabled={runningHealthCheck}>
            {runningHealthCheck ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Shield className="h-3.5 w-3.5 mr-1" />}
            Run Health Check
          </Button>
          <Button size="sm" onClick={handleCalculateScores} disabled={calculating}>
            {calculating ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Brain className="h-3.5 w-3.5 mr-1" />}
            Calculate Scores
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full md:w-auto flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="overview" className="text-xs"><BarChart3 className="w-3.5 h-3.5 mr-1" /> Overview</TabsTrigger>
          <TabsTrigger value="events" className="text-xs"><Activity className="w-3.5 h-3.5 mr-1" /> Events</TabsTrigger>
          <TabsTrigger value="scores" className="text-xs"><Target className="w-3.5 h-3.5 mr-1" /> Health Scores</TabsTrigger>
          <TabsTrigger value="errors" className="text-xs"><AlertTriangle className="w-3.5 h-3.5 mr-1" /> Errors</TabsTrigger>
          <TabsTrigger value="health" className="text-xs"><Shield className="w-3.5 h-3.5 mr-1" /> System Health</TabsTrigger>
          <TabsTrigger value="nudges" className="text-xs"><Bell className="w-3.5 h-3.5 mr-1" /> Nudges</TabsTrigger>
          <TabsTrigger value="digests" className="text-xs"><Send className="w-3.5 h-3.5 mr-1" /> Digests</TabsTrigger>
          <TabsTrigger value="recommendations" className="text-xs"><Lightbulb className="w-3.5 h-3.5 mr-1" /> Learning</TabsTrigger>
          <TabsTrigger value="activation" className="text-xs"><Zap className="w-3.5 h-3.5 mr-1" /> Activation</TabsTrigger>
        </TabsList>

        {/* ======== OVERVIEW TAB ======== */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          {loading ? <LoadingSkeleton /> : overview && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <KPICard icon={Users} label="Total Users" value={overview.totalUsers} />
                <KPICard icon={Activity} label="Events (7d)" value={overview.totalEvents7d.toLocaleString()} />
                <KPICard icon={AlertTriangle} label="Errors (7d)" value={overview.totalErrors7d} color={overview.totalErrors7d > 0 ? 'text-red-600' : undefined} />
                <Card>
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                      <Shield className="h-3.5 w-3.5" /> System Status
                    </div>
                    {overview.systemHealth ? (
                      <Badge className={`${statusColor(overview.systemHealth.status)} text-xs`}>
                        {overview.systemHealth.status.toUpperCase()}
                      </Badge>
                    ) : (
                      <span className="text-xs text-gray-400">No checks yet</span>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Health Score Distribution */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">User Health Score Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-3 items-end">
                    {[
                      { segment: 'green', label: 'Healthy (75-100)', count: overview.segmentCounts.green, color: 'bg-green-500' },
                      { segment: 'yellow', label: 'At Risk (40-74)', count: overview.segmentCounts.yellow, color: 'bg-yellow-500' },
                      { segment: 'red', label: 'Churning (0-39)', count: overview.segmentCounts.red, color: 'bg-red-500' },
                      { segment: 'unscored', label: 'Not Scored', count: overview.segmentCounts.unscored, color: 'bg-gray-300' },
                    ].map(s => {
                      const total = overview.totalUsers || 1;
                      const pct = Math.round((s.count / total) * 100);
                      return (
                        <div key={s.segment} className="flex-1 text-center">
                          <div className="relative h-24 flex items-end justify-center">
                            <div className={`${s.color} rounded-t-sm w-full`} style={{ height: `${Math.max(4, pct)}%` }} />
                          </div>
                          <p className="text-lg font-bold mt-1">{s.count}</p>
                          <p className="text-[10px] text-muted-foreground">{s.label}</p>
                          <p className="text-[9px] text-muted-foreground">{pct}%</p>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Event Breakdown */}
              {overview.eventBreakdown.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Event Types (Last 7 Days)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                      {overview.eventBreakdown.map(e => (
                        <div key={e.type} className="p-2 rounded bg-muted/50 border text-center">
                          <p className="text-xs font-mono text-muted-foreground">{e.type}</p>
                          <p className="text-lg font-bold">{e.count.toLocaleString()}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* ======== EVENTS TAB ======== */}
        <TabsContent value="events" className="mt-4 space-y-4">
          {/* Filter bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Badge
              variant={eventFilter === '' ? 'default' : 'outline'}
              className="cursor-pointer text-[10px]"
              onClick={() => { setEventFilter(''); setEventsPage(1); }}
            >All</Badge>
            {eventTypes.map(et => (
              <Badge
                key={et.type}
                variant={eventFilter === et.type ? 'default' : 'outline'}
                className="cursor-pointer text-[10px]"
                onClick={() => { setEventFilter(et.type); setEventsPage(1); }}
              >{et.type} ({et.count})</Badge>
            ))}
          </div>

          {loading ? <LoadingSkeleton /> : (
            <>
              <div className="text-xs text-muted-foreground">{eventsTotal.toLocaleString()} events</div>
              <div className="space-y-1">
                {events.map(e => (
                  <div key={e.id} className="flex items-center gap-3 p-2 rounded border bg-card text-xs hover:bg-muted/30">
                    <Badge variant="outline" className="text-[9px] font-mono shrink-0">{e.eventType}</Badge>
                    <span className="font-medium truncate flex-1">{e.eventName}</span>
                    <span className="text-muted-foreground truncate max-w-[150px]">{e.page || '—'}</span>
                    <span className="text-muted-foreground shrink-0">{e.user?.email?.split('@')[0] || 'anon'}</span>
                    {e.duration && <span className="text-muted-foreground shrink-0">{e.duration}ms</span>}
                    <span className="text-muted-foreground shrink-0">{new Date(e.createdAt).toLocaleTimeString()}</span>
                  </div>
                ))}
                {events.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No events recorded yet. Events will appear as users interact with the app.</p>}
              </div>
              {eventsTotal > 50 && (
                <div className="flex items-center justify-center gap-2">
                  <Button size="sm" variant="outline" disabled={eventsPage <= 1} onClick={() => setEventsPage(p => p - 1)}>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="text-xs text-muted-foreground">Page {eventsPage}</span>
                  <Button size="sm" variant="outline" disabled={eventsPage >= Math.ceil(eventsTotal / 50)} onClick={() => setEventsPage(p => p + 1)}>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ======== HEALTH SCORES TAB ======== */}
        <TabsContent value="scores" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{scores.length} users scored</p>
            <Button size="sm" onClick={handleCalculateScores} disabled={calculating}>
              {calculating ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
              Recalculate All
            </Button>
          </div>
          {loading ? <LoadingSkeleton /> : (
            <div className="space-y-2">
              {scores.map(s => {
                const risks = s.riskFactors ? JSON.parse(s.riskFactors) as string[] : [];
                return (
                  <Card key={s.id} className="overflow-hidden">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full ${segmentColor(s.segment)} flex items-center justify-center text-white font-bold text-sm`}>
                          {s.overallScore}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">{s.user.name || s.user.email}</p>
                            <Badge variant="outline" className="text-[9px]">{s.user.plan}</Badge>
                            <Badge variant="outline" className={`text-[9px] capitalize ${s.segment === 'green' ? 'bg-green-50 text-green-700' : s.segment === 'yellow' ? 'bg-yellow-50 text-yellow-700' : 'bg-red-50 text-red-700'}`}>{s.segment}</Badge>
                          </div>
                          <p className="text-[10px] text-muted-foreground">{s.user.email}</p>
                        </div>
                        <div className="hidden sm:flex gap-2">
                          {[
                            { label: 'Recency', val: s.recencyScore, weight: '30%' },
                            { label: 'Frequency', val: s.frequencyScore, weight: '25%' },
                            { label: 'Breadth', val: s.breadthScore, weight: '20%' },
                            { label: 'Depth', val: s.depthScore, weight: '15%' },
                            { label: 'Streak', val: s.streakScore, weight: '10%' },
                          ].map(d => (
                            <div key={d.label} className="text-center w-14">
                              <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                <div className={`h-full rounded-full ${d.val >= 70 ? 'bg-green-500' : d.val >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${d.val}%` }} />
                              </div>
                              <p className="text-[9px] text-muted-foreground mt-0.5">{d.label}</p>
                              <p className="text-[10px] font-bold">{d.val}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      {risks.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {risks.map((r, i) => (
                            <Badge key={i} variant="outline" className="text-[9px] bg-red-50 text-red-600">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5" /> {r}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {scores.length === 0 && (
                <div className="text-center py-12">
                  <Target className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No health scores calculated yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">Click &quot;Calculate Scores&quot; to generate health scores for all users.</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ======== ERRORS TAB ======== */}
        <TabsContent value="errors" className="mt-4 space-y-4">
          {/* Error type summary */}
          {errorSummary.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {errorSummary.map(es => (
                <Badge key={es.type} variant="outline" className="text-[10px] font-mono">
                  {es.type}: {es.count}
                </Badge>
              ))}
            </div>
          )}

          {loading ? <LoadingSkeleton /> : (
            <>
              <div className="text-xs text-muted-foreground">{errorsTotal} total errors</div>
              <div className="space-y-2">
                {errors.map(e => (
                  <Card key={e.id} className={`overflow-hidden ${e.resolved ? 'opacity-50' : ''}`}>
                    <CardContent className="p-3">
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 mt-0.5">
                          {e.resolved ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <XCircle className="h-4 w-4 text-red-500" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className={`text-[9px] ${severityBadge(e.severity)}`}>{e.severity}</Badge>
                            <Badge variant="outline" className="text-[9px] font-mono">{e.errorType}</Badge>
                            <span className="text-[10px] text-muted-foreground">{e.page || '—'}</span>
                            <span className="text-[10px] text-muted-foreground">{new Date(e.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-xs mt-1 font-mono break-all">{e.message}</p>
                          {e.stack && (
                            <details className="mt-1">
                              <summary className="text-[10px] text-muted-foreground cursor-pointer">Stack trace</summary>
                              <pre className="text-[9px] bg-gray-950 text-gray-300 p-2 rounded mt-1 overflow-x-auto max-h-32">{e.stack}</pre>
                            </details>
                          )}
                          {e.user && <p className="text-[10px] text-muted-foreground mt-1">User: {e.user.email}</p>}
                        </div>
                        {!e.resolved && (
                          <Button size="sm" variant="ghost" className="shrink-0 text-xs" onClick={() => handleResolveError(e.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Resolve
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {errors.length === 0 && (
                  <div className="text-center py-12">
                    <CheckCircle2 className="h-10 w-10 text-green-500 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">No errors recorded. Looking good!</p>
                  </div>
                )}
              </div>
              {errorsTotal > 50 && (
                <div className="flex items-center justify-center gap-2">
                  <Button size="sm" variant="outline" disabled={errorsPage <= 1} onClick={() => setErrorsPage(p => p - 1)}>
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="text-xs text-muted-foreground">Page {errorsPage}</span>
                  <Button size="sm" variant="outline" disabled={errorsPage >= Math.ceil(errorsTotal / 50)} onClick={() => setErrorsPage(p => p + 1)}>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* ======== SYSTEM HEALTH TAB ======== */}
        <TabsContent value="health" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{healthChecks.length} recent checks</p>
            <Button size="sm" variant="outline" onClick={handleRunHealthCheck} disabled={runningHealthCheck}>
              {runningHealthCheck ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
              Run Now
            </Button>
          </div>
          {loading ? <LoadingSkeleton /> : (
            <div className="space-y-3">
              {healthChecks.map(hc => {
                let checks: Array<{ name: string; status: string; duration: number; message?: string }> = [];
                try { checks = JSON.parse(hc.results); } catch {}
                return (
                  <Card key={hc.id} className="overflow-hidden">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Badge className={`${statusColor(hc.status)} text-xs`}>
                            {hc.status.toUpperCase()}
                          </Badge>
                          <span className="text-xs text-muted-foreground">{hc.duration}ms</span>
                          <span className="text-xs text-muted-foreground">
                            {hc.totalCount - hc.failedCount}/{hc.totalCount} passed
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground">{new Date(hc.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {checks.map((c, i) => (
                          <div key={i} className={`p-2 rounded border ${c.status === 'pass' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                            <div className="flex items-center gap-1.5">
                              {c.status === 'pass' ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> : <XCircle className="h-3.5 w-3.5 text-red-600" />}
                              <span className="text-xs font-medium">{c.name.replace(/_/g, ' ')}</span>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-0.5">{c.duration}ms</p>
                            {c.message && <p className="text-[10px] text-red-600 mt-0.5 truncate">{c.message}</p>}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {healthChecks.length === 0 && (
                <div className="text-center py-12">
                  <Shield className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No health checks run yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">Click &quot;Run Now&quot; to check system health.</p>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ======== NUDGES TAB ======== */}
        <TabsContent value="nudges" className="mt-4 space-y-4">
          {loading ? <LoadingSkeleton /> : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={Bell} label="Active Nudges" value={nudgeStats.totalActive} />
                <KPICard icon={MousePointerClick} label="Clicked" value={nudgeStats.totalClicked} color="text-green-600" />
                <KPICard icon={XCircle} label="Dismissed" value={nudgeStats.totalDismissed} color="text-amber-600" />
                <KPICard icon={TrendingUp} label="CTR" value={(() => { const t = nudgeStats.totalClicked + nudgeStats.totalDismissed; return t > 0 ? Math.round((nudgeStats.totalClicked / t) * 100) + '%' : 'N/A'; })()} />
              </div>
              {nudgeStats.typeBreakdown.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {nudgeStats.typeBreakdown.map((t: any) => (
                    <Badge key={t.type} variant="secondary" className="text-xs">{t.type}: {t.count}</Badge>
                  ))}
                </div>
              )}
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left p-2 font-medium">User</th>
                      <th className="text-left p-2 font-medium">Type</th>
                      <th className="text-left p-2 font-medium">Rule</th>
                      <th className="text-left p-2 font-medium">Title</th>
                      <th className="text-left p-2 font-medium">Status</th>
                      <th className="text-left p-2 font-medium">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nudges.map((n: any) => (
                      <tr key={n.id} className="border-t">
                        <td className="p-2 text-muted-foreground">{n.user?.email || 'anonymous'}</td>
                        <td className="p-2"><Badge variant="outline" className="text-[10px]">{n.nudgeType}</Badge></td>
                        <td className="p-2 font-mono text-[10px]">{n.triggerRule}</td>
                        <td className="p-2 max-w-[200px] truncate">{n.title}</td>
                        <td className="p-2">
                          <Badge className={`text-[10px] ${n.status === 'clicked' ? 'bg-green-100 text-green-700' : n.status === 'dismissed' ? 'bg-amber-100 text-amber-700' : n.status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                            {n.status}
                          </Badge>
                        </td>
                        <td className="p-2 text-muted-foreground">{new Date(n.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {nudges.length === 0 && (
                      <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">No nudges generated yet. Nudges fire automatically when users meet trigger conditions.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TabsContent>

        {/* ======== DIGESTS TAB ======== */}
        <TabsContent value="digests" className="mt-4 space-y-4">
          {loading ? <LoadingSkeleton /> : (
            <>
              <div className="flex items-center justify-between">
                <div className="grid grid-cols-3 gap-3 flex-1 mr-4">
                  <KPICard icon={Send} label="Total Digests" value={digestStats.totalDigests} />
                  <KPICard icon={Eye} label="Read" value={digestStats.readCount} />
                  <KPICard icon={TrendingUp} label="Read Rate" value={`${digestStats.readRate}%`} color={digestStats.readRate > 50 ? 'text-green-600' : 'text-amber-600'} />
                </div>
                <Button size="sm" onClick={async () => {
                  setGeneratingDigests(true);
                  try {
                    await fetch('/api/admin/growth-intelligence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'generate_all_digests' }) });
                    toast.success('Digest generation triggered for all users');
                    fetchTab('digests');
                  } catch { toast.error('Failed'); }
                  setGeneratingDigests(false);
                }} disabled={generatingDigests}>
                  {generatingDigests ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-1" />}
                  Generate All
                </Button>
              </div>
              <div className="space-y-3">
                {digests.map((d: any) => {
                  const weekLabel = `${new Date(d.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${new Date(d.weekEnd).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
                  return (
                    <Card key={d.id}>
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-medium">{d.user?.name || d.user?.email || 'Unknown'}</span>
                              <Badge variant="secondary" className="text-[10px]">{weekLabel}</Badge>
                              <Badge className={`text-[10px] ${d.status === 'read' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>{d.status}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">{d.summary}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
                {digests.length === 0 && (
                  <div className="text-center py-8">
                    <Send className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No digests generated yet. Click &quot;Generate All&quot; to create weekly digests.</p>
                  </div>
                )}
              </div>
            </>
          )}
        </TabsContent>

        {/* ======== RECOMMENDATIONS TAB ======== */}
        <TabsContent value="recommendations" className="mt-4 space-y-4">
          {loading ? <LoadingSkeleton /> : (
            <>
              <div className="flex items-center justify-between">
                <div className="grid grid-cols-3 gap-3 flex-1 mr-4">
                  <KPICard icon={Lightbulb} label="Total Recs" value={recommendations.length} />
                  <KPICard icon={CheckCircle2} label="Completion Rate" value={`${recStats.completionRate}%`} color={recStats.completionRate > 20 ? 'text-green-600' : 'text-amber-600'} />
                  <KPICard icon={BookOpen} label="Types" value={recStats.typeBreakdown.length} />
                </div>
                <Button size="sm" onClick={async () => {
                  setGeneratingRecs(true);
                  try {
                    await fetch('/api/admin/growth-intelligence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'generate_all_recommendations' }) });
                    toast.success('Recommendations generated for all users');
                    fetchTab('recommendations');
                  } catch { toast.error('Failed'); }
                  setGeneratingRecs(false);
                }} disabled={generatingRecs}>
                  {generatingRecs ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
                  Generate All
                </Button>
              </div>
              {recStats.typeBreakdown.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {recStats.typeBreakdown.map((t: any) => (
                    <Badge key={t.type} variant="secondary" className="text-xs">{t.type}: {t.count}</Badge>
                  ))}
                </div>
              )}
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left p-2 font-medium">User</th>
                      <th className="text-left p-2 font-medium">Type</th>
                      <th className="text-left p-2 font-medium">Recommendation</th>
                      <th className="text-left p-2 font-medium">Source</th>
                      <th className="text-left p-2 font-medium">Score</th>
                      <th className="text-left p-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recommendations.map((r: any) => (
                      <tr key={r.id} className="border-t">
                        <td className="p-2 text-muted-foreground">{r.user?.email || 'unknown'}</td>
                        <td className="p-2"><Badge variant="outline" className="text-[10px]">{r.recType}</Badge></td>
                        <td className="p-2">
                          <p className="font-medium">{r.targetLabel}</p>
                          <p className="text-muted-foreground line-clamp-1">{r.reason}</p>
                        </td>
                        <td className="p-2">
                          <Badge className={`text-[10px] ${r.source === 'health_score' ? 'bg-amber-100 text-amber-700' : r.source === 'ai' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}`}>{r.source}</Badge>
                        </td>
                        <td className="p-2 font-mono">{(r.score * 100).toFixed(0)}%</td>
                        <td className="p-2">
                          <Badge className={`text-[10px] ${r.status === 'completed' ? 'bg-green-100 text-green-700' : r.status === 'dismissed' ? 'bg-amber-100 text-amber-700' : r.status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>{r.status}</Badge>
                        </td>
                      </tr>
                    ))}
                    {recommendations.length === 0 && (
                      <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">No recommendations generated yet. Click &quot;Generate All&quot; to create personalized recommendations.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </TabsContent>

        {/* ======== ACTIVATION TAB ======== */}
        <TabsContent value="activation" className="mt-4 space-y-4">
          {loading ? <LoadingSkeleton /> : !activationData ? <p className="text-sm text-muted-foreground">No data</p> : (
            <>
              {/* North Star: Aha Moment */}
              {activationData.ahaMoment && (
                <Card className="border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Zap className="w-5 h-5 text-primary" /> Identified Aha Moment
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl font-bold text-primary">{activationData.ahaMoment.label}</div>
                      <Badge variant="secondary" className="text-xs">+{activationData.ahaMoment.retentionLift}% retention lift</Badge>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-background rounded-lg p-3 border">
                        <p className="text-[10px] text-muted-foreground uppercase">Completion Rate</p>
                        <p className="text-lg font-bold">{activationData.ahaMoment.completionRate}%</p>
                      </div>
                      <div className="bg-background rounded-lg p-3 border">
                        <p className="text-[10px] text-muted-foreground uppercase">Retention With</p>
                        <p className="text-lg font-bold text-green-600">{activationData.ahaMoment.retentionWith}%</p>
                      </div>
                      <div className="bg-background rounded-lg p-3 border">
                        <p className="text-[10px] text-muted-foreground uppercase">Retention Without</p>
                        <p className="text-lg font-bold text-red-500">{activationData.ahaMoment.retentionWithout}%</p>
                      </div>
                      <div className="bg-background rounded-lg p-3 border">
                        <p className="text-[10px] text-muted-foreground uppercase">Week-1 Activation</p>
                        <p className="text-lg font-bold text-primary">{activationData.ahaMoment.firstWeekActivationRate}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Overview Cards */}
              <div className="grid grid-cols-3 gap-3">
                <StatCard icon={Users} label="Total Users" value={activationData.totalUsers} />
                <StatCard icon={CheckCircle2} label="30-Day Retained" value={activationData.totalRetained} color="text-green-600" />
                <StatCard icon={Target} label="Retention Rate" value={`${activationData.overallRetention}%`} color="text-primary" />
              </div>

              {/* Activation Funnel */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Activation Funnel &amp; Retention Correlation</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {(activationData.funnel || []).map((item: any) => (
                      <div key={item.key} className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/30 transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{item.label}</p>
                          <p className="text-[10px] text-muted-foreground">{item.totalCompleted} users ({item.completionRate}%)</p>
                        </div>
                        <div className="text-right space-y-0.5 flex-shrink-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-muted-foreground">Retention:</span>
                            <span className="font-semibold text-green-600">{item.retentionWith}%</span>
                            <span className="text-muted-foreground">vs</span>
                            <span className="font-semibold text-red-500">{item.retentionWithout}%</span>
                          </div>
                          <div className="text-right">
                            <Badge variant={item.retentionLift > 50 ? 'default' : 'secondary'} className="text-[10px]">
                              {item.retentionLift > 0 ? '+' : ''}{item.retentionLift}% lift
                            </Badge>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ============================================
// HELPER COMPONENTS
// ============================================

function KPICard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color?: string }) {
  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
          <Icon className="h-3.5 w-3.5" /> {label}
        </div>
        <p className={`text-xl font-bold ${color || ''}`}>{value}</p>
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}
