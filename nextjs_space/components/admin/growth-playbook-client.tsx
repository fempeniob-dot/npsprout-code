'use client';

import { useState, useEffect } from 'react';
import {
  BookOpen, ChevronDown, ChevronRight, CheckCircle2, Circle, AlertCircle,
  Share2, Users, Award, FileText, Megaphone, Lightbulb, Target,
  ArrowRight, Globe, ExternalLink, TrendingUp, Loader2, RefreshCw
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ACADEMY_STRATEGIES,
  ACADEMY_RESEARCH_INSIGHTS,
  ACADEMY_WAVE_DESCRIPTIONS,
  ACADEMY_BOTTOM_LINE,
  CURRENT_ACADEMY_AUDIT,
  type AcademyStrategy,
} from '@/lib/academy-strategy-data';

const CATEGORY_ICONS: Record<string, typeof Share2> = {
  sharing: Share2,
  acquisition: Users,
  credentials: Award,
  content: FileText,
  referral: Megaphone,
};

const IMPACT_COLORS: Record<string, string> = {
  critical: 'bg-red-100 text-red-800 border-red-200',
  high: 'bg-amber-100 text-amber-800 border-amber-200',
  medium: 'bg-violet-100 text-violet-800 border-violet-200',
};

const EFFORT_COLORS: Record<string, string> = {
  low: 'bg-green-100 text-green-800',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-red-100 text-red-800',
};

const STATUS_CONFIGS: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  complete: { label: 'Complete', color: 'text-green-600', icon: CheckCircle2 },
  in_progress: { label: 'In Progress', color: 'text-amber-600', icon: AlertCircle },
  not_started: { label: 'Not Started', color: 'text-gray-400', icon: Circle },
};

interface LiveMetrics {
  totalShares: number;
  totalReferrals: number;
  totalCertificates: number;
  shareRate: string;
}

export function GrowthPlaybookClient() {
  const [expandedStrategy, setExpandedStrategy] = useState<string | null>(null);
  const [activeWave, setActiveWave] = useState<'all' | 'A' | 'B' | 'C'>('all');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showResearch, setShowResearch] = useState(false);
  const [metrics, setMetrics] = useState<LiveMetrics | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch('/api/admin/academy-analytics');
        if (res.ok) {
          const data = await res.json();
          setMetrics({
            totalShares: data.shares.total,
            totalReferrals: data.referrals.total,
            totalCertificates: data.funnel.totalCertificates,
            shareRate: data.funnel.totalCertificates > 0
              ? `${((data.shares.total / data.funnel.totalCertificates) * 100).toFixed(0)}%`
              : '0%',
          });
        }
      } catch (e) {
        console.error('Failed to fetch metrics:', e);
      } finally {
        setLoadingMetrics(false);
      }
    };
    fetchMetrics();
  }, []);

  const filteredStrategies = ACADEMY_STRATEGIES.filter(s => {
    if (activeWave !== 'all' && s.wave !== activeWave) return false;
    if (activeCategory !== 'all' && s.category !== activeCategory) return false;
    return true;
  });

  const completedCount = ACADEMY_STRATEGIES.filter(s => s.status === 'complete').length;
  const inProgressCount = ACADEMY_STRATEGIES.filter(s => s.status === 'in_progress').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Growth Playbook</h1>
        <p className="text-sm text-gray-500 mt-1">
          Research-backed academy growth strategies with live metrics. Your actionable reference for what to build next.
        </p>
      </div>

      {/* Live Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span className="text-xs text-gray-500">Certificates</span>
          </div>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {loadingMetrics ? <Loader2 className="w-4 h-4 animate-spin" /> : metrics?.totalCertificates ?? 0}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-purple-500" />
            <span className="text-xs text-gray-500">Shares</span>
          </div>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {loadingMetrics ? <Loader2 className="w-4 h-4 animate-spin" /> : metrics?.totalShares ?? 0}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-green-500" />
            <span className="text-xs text-gray-500">Referrals</span>
          </div>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {loadingMetrics ? <Loader2 className="w-4 h-4 animate-spin" /> : metrics?.totalReferrals ?? 0}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-violet-500" />
            <span className="text-xs text-gray-500">Share Rate</span>
          </div>
          <p className="text-xl font-bold text-gray-900 mt-1">
            {loadingMetrics ? <Loader2 className="w-4 h-4 animate-spin" /> : metrics?.shareRate ?? '0%'}
          </p>
        </div>
      </div>

      {/* Progress + What to Build Next */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-700">Strategy Progress</p>
              <span className="text-xs text-gray-400">{completedCount}/{ACADEMY_STRATEGIES.length} complete</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-[#23864f] rounded-full transition-all"
                style={{ width: `${(completedCount / ACADEMY_STRATEGIES.length) * 100}%` }}
              />
            </div>
            <div className="flex gap-4 text-xs">
              <span className="flex items-center gap-1 text-green-600"><CheckCircle2 className="w-3 h-3" />{completedCount} done</span>
              <span className="flex items-center gap-1 text-amber-600"><AlertCircle className="w-3 h-3" />{inProgressCount} in progress</span>
              <span className="flex items-center gap-1 text-gray-400"><Circle className="w-3 h-3" />{ACADEMY_STRATEGIES.length - completedCount - inProgressCount} pending</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-[#23864f] to-[#1c6d41] text-white">
          <CardContent className="pt-5">
            <p className="text-sm font-medium text-white/80 mb-2">Highest Leverage Next Step</p>
            <p className="text-sm leading-relaxed text-white/95">{ACADEMY_BOTTOM_LINE.highestLeverage}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="flex items-center gap-1 mr-2">
          <span className="text-xs text-gray-500 font-medium">Wave:</span>
          {(['all', 'A', 'B', 'C'] as const).map(w => (
            <button
              key={w}
              onClick={() => setActiveWave(w)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                activeWave === w
                  ? 'bg-[#23864f] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {w === 'all' ? 'All' : `Wave ${w}`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-500 font-medium">Category:</span>
          {['all', 'sharing', 'acquisition', 'credentials', 'content', 'referral'].map(c => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors capitalize ${
                activeCategory === c
                  ? 'bg-[#23864f] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Strategies */}
      <div className="space-y-3">
        {filteredStrategies.map(strategy => {
          const isExpanded = expandedStrategy === strategy.id;
          const statusCfg = STATUS_CONFIGS[strategy.status];
          const StatusIcon = statusCfg.icon;
          const CategoryIcon = CATEGORY_ICONS[strategy.category] || Target;

          return (
            <Card key={strategy.id} className={`transition-all ${isExpanded ? 'ring-1 ring-[#23864f]/20 shadow-md' : ''}`}>
              <button
                onClick={() => setExpandedStrategy(isExpanded ? null : strategy.id)}
                className="w-full text-left"
              >
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <CategoryIcon className="w-5 h-5 text-[#23864f]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-gray-900">{strategy.title}</h3>
                        <Badge variant="outline" className="text-[10px]">Wave {strategy.wave}</Badge>
                        <Badge className={`text-[10px] border ${IMPACT_COLORS[strategy.impact]}`}>{strategy.impact} impact</Badge>
                        <Badge className={`text-[10px] ${EFFORT_COLORS[strategy.effort]}`}>{strategy.effort} effort</Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{strategy.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusIcon className={`w-4 h-4 ${statusCfg.color}`} />
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                    </div>
                  </div>
                </CardContent>
              </button>

              {isExpanded && (
                <div className="px-6 pb-6 border-t border-gray-100">
                  <div className="pt-4 space-y-5">
                    {/* Problem */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">The Problem</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{strategy.problem}</p>
                    </div>

                    {/* Case Studies */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Case Studies</p>
                      <div className="space-y-2">
                        {strategy.caseStudies.map((cs, i) => (
                          <div key={i} className="bg-gray-50 rounded-lg p-3">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-bold text-[#23864f]">{cs.company}</span>
                              {cs.metric && <Badge variant="secondary" className="text-[10px]">{cs.metric}</Badge>}
                            </div>
                            <p className="text-xs text-gray-600 leading-relaxed">{cs.insight}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Application */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">How to Apply</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{strategy.applicationToApp}</p>
                    </div>

                    {/* Implementation Steps */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Implementation Steps</p>
                      <div className="space-y-2">
                        {strategy.implementationSteps.map((step, i) => (
                          <div key={i} className="flex gap-3">
                            <div className="w-6 h-6 rounded-full bg-[#23864f] text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                              {i + 1}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-900">{step.step}</p>
                              <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Platform Notes */}
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Platform Notes</p>
                      <div className="space-y-2">
                        {strategy.platformNotes.map((pn, i) => (
                          <div
                            key={i}
                            className={`rounded-lg p-3 text-xs leading-relaxed ${
                              pn.platform === 'facebook'
                                ? 'bg-violet-50 border border-violet-100 text-violet-900'
                                : pn.platform === 'linkedin'
                                ? 'bg-violet-50 border border-violet-100 text-violet-900'
                                : 'bg-gray-50 border border-gray-100 text-gray-700'
                            }`}
                          >
                            <span className="font-bold uppercase text-[10px] tracking-wider">
                              {pn.platform === 'facebook' ? '🟦 Facebook' : pn.platform === 'linkedin' ? '🟦 LinkedIn' : pn.platform === 'twitter' ? '⬛ X/Twitter' : '🌐 General'}
                            </span>
                            <p className="mt-1">{pn.note}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Research Insights Toggle */}
      <Card>
        <button
          onClick={() => setShowResearch(!showResearch)}
          className="w-full text-left"
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-amber-500" /> Research Library ({ACADEMY_RESEARCH_INSIGHTS.length} insights)
              </CardTitle>
              {showResearch ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-gray-400" />}
            </div>
          </CardHeader>
        </button>
        {showResearch && (
          <CardContent className="pt-0">
            <div className="space-y-4">
              {ACADEMY_RESEARCH_INSIGHTS.map((insight, i) => (
                <div key={i} className="border border-gray-100 rounded-lg p-4">
                  <p className="text-xs font-bold text-[#23864f] mb-1">{insight.source}</p>
                  <p className="text-sm text-gray-700 leading-relaxed mb-2">{insight.finding}</p>
                  <div className="bg-amber-50 border border-amber-100 rounded-md p-2">
                    <p className="text-xs text-amber-800"><strong>Relevance:</strong> {insight.relevance}</p>
                  </div>
                  {insight.facebookAngle && (
                    <div className="bg-violet-50 border border-violet-100 rounded-md p-2 mt-2">
                      <p className="text-xs text-violet-800"><strong>🟦 Facebook Angle:</strong> {insight.facebookAngle}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Current Audit */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Current Academy Audit</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-2">Strengths</p>
              <ul className="space-y-1.5">
                {CURRENT_ACADEMY_AUDIT.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0 mt-0.5" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-red-700 uppercase tracking-wider mb-2">Gaps to Address</p>
              <ul className="space-y-1.5">
                {CURRENT_ACADEMY_AUDIT.gaps.map((g, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bottom Line */}
      <Card className="bg-gradient-to-br from-gray-900 to-gray-800 text-white">
        <CardContent className="pt-6 pb-6">
          <h3 className="text-lg font-bold mb-3">The Bottom Line</h3>
          <p className="text-sm text-white/90 leading-relaxed mb-3">{ACADEMY_BOTTOM_LINE.summary}</p>
          <div className="bg-white/10 rounded-lg p-4 mb-3">
            <p className="text-xs font-bold text-white/70 uppercase tracking-wider mb-1">Key Insight</p>
            <p className="text-sm text-white/90 leading-relaxed">{ACADEMY_BOTTOM_LINE.keyInsight}</p>
          </div>
          <div className="bg-violet-500/20 border border-violet-400/30 rounded-lg p-4">
            <p className="text-xs font-bold text-violet-300 uppercase tracking-wider mb-1">🟦 Facebook Strategy</p>
            <p className="text-sm text-white/90 leading-relaxed">{ACADEMY_BOTTOM_LINE.facebookInsight}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
