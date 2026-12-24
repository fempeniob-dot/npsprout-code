'use client';

import { useState, useEffect } from 'react';
import {
  GraduationCap, Share2, Users, TrendingUp, Award, ArrowRight,
  BarChart3, Globe, Loader2, RefreshCw, ExternalLink, UserPlus
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface FunnelData {
  totalUsers: number;
  usersStartedCourse: number;
  usersCompletedCourse: number;
  totalCertificates: number;
}

interface CourseBreakdown {
  slug: string;
  title: string;
  lessonCount: number;
  started: number;
  completed: number;
  certificates: number;
}

interface ShareData {
  total: number;
  byPlatform: Record<string, number>;
  byType: Record<string, number>;
  byDay: Record<string, number>;
}

interface ReferralData {
  total: number;
  converted: number;
  bySource: Record<string, number>;
  topReferrers: Array<{ name: string; email: string; count: number; converted: number }>;
}

interface ActivityItem {
  type: 'share' | 'referral';
  platform?: string;
  entityTitle?: string;
  shareType?: string;
  referrerName?: string;
  referredName?: string;
  source?: string;
  converted?: boolean;
  createdAt: string;
}

interface AnalyticsData {
  funnel: FunnelData;
  courseBreakdown: CourseBreakdown[];
  shares: ShareData;
  referrals: ReferralData;
  recentActivity: ActivityItem[];
}

const PLATFORM_COLORS: Record<string, string> = {
  facebook: 'bg-violet-500',
  linkedin: 'bg-violet-600',
  twitter: 'bg-gray-800',
  clipboard: 'bg-gray-400',
  text: 'bg-green-500',
};

const PLATFORM_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  twitter: 'X / Twitter',
  clipboard: 'Link Copy',
  text: 'Text Message',
};

export function AcademyAnalyticsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/academy-analytics');
      if (res.ok) setData(await res.json());
    } catch (e) {
      console.error('Failed to fetch academy analytics:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[#23864f]" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-20 text-gray-500">
        <p>Failed to load analytics data.</p>
        <Button onClick={fetchData} variant="outline" className="mt-4">Retry</Button>
      </div>
    );
  }

  const { funnel, courseBreakdown, shares, referrals, recentActivity } = data;

  const conversionRate = funnel.totalUsers > 0
    ? ((funnel.usersCompletedCourse / funnel.totalUsers) * 100).toFixed(1)
    : '0';
  const shareRate = funnel.totalCertificates > 0
    ? ((shares.total / funnel.totalCertificates) * 100).toFixed(0)
    : '0';
  const referralConversion = referrals.total > 0
    ? ((referrals.converted / referrals.total) * 100).toFixed(0)
    : '0';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Academy Growth Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">Track the viral loop: completions → shares → referrals → signups</p>
        </div>
        <Button onClick={fetchData} variant="outline" size="sm" className="gap-2">
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      {/* Funnel Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-violet-50 flex items-center justify-center">
                <Users className="w-5 h-5 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{funnel.totalUsers}</p>
                <p className="text-xs text-gray-500">Total Users</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{funnel.usersStartedCourse}</p>
                <p className="text-xs text-gray-500">Started a Course</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                <Award className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{funnel.totalCertificates}</p>
                <p className="text-xs text-gray-500">Certificates Earned</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                <Share2 className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{shares.total}</p>
                <p className="text-xs text-gray-500">Total Shares</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Conversion Funnel Visual */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#23864f]" /> Viral Funnel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { label: 'Signed Up', value: funnel.totalUsers, color: 'bg-gray-200' },
              { label: 'Started a Course', value: funnel.usersStartedCourse, color: 'bg-violet-200' },
              { label: 'Completed a Course', value: funnel.usersCompletedCourse, color: 'bg-amber-200' },
              { label: 'Earned Certificate', value: funnel.totalCertificates, color: 'bg-green-200' },
              { label: 'Shared Certificate', value: shares.total, color: 'bg-purple-200' },
              { label: 'Referred Someone', value: referrals.total, color: 'bg-pink-200' },
            ].map((step, i) => {
              const maxVal = Math.max(funnel.totalUsers, 1);
              const pct = (step.value / maxVal) * 100;
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 w-36 text-right">{step.label}</span>
                  <div className="flex-1 h-7 bg-gray-50 rounded-full overflow-hidden relative">
                    <div className={`h-full ${step.color} rounded-full transition-all`} style={{ width: `${Math.max(pct, 2)}%` }} />
                    <span className="absolute inset-0 flex items-center px-3 text-xs font-medium text-gray-700">
                      {step.value}
                    </span>
                  </div>
                  {i > 0 && (
                    <span className="text-xs text-gray-400 w-12 text-right">
                      {funnel.totalUsers > 0 ? `${((step.value / funnel.totalUsers) * 100).toFixed(0)}%` : '0%'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-gray-100">
            <div className="text-center">
              <p className="text-lg font-bold text-[#23864f]">{conversionRate}%</p>
              <p className="text-xs text-gray-500">Completion Rate</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-[#23864f]">{shareRate}%</p>
              <p className="text-xs text-gray-500">Share Rate</p>
            </div>
            <div className="text-center">
              <p className="text-lg font-bold text-[#23864f]">{referralConversion}%</p>
              <p className="text-xs text-gray-500">Referral Conversion</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Course Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#23864f]" /> Course Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {courseBreakdown.map(c => (
                <div key={c.slug} className="border border-gray-100 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-900 truncate flex-1 mr-2">{c.title}</p>
                    <Badge variant="outline" className="text-xs flex-shrink-0">
                      {c.certificates} cert{c.certificates !== 1 ? 's' : ''}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span>{c.started} started</span>
                    <span>{c.completed} completed</span>
                    <span className="text-gray-300">|</span>
                    <span>{c.started > 0 ? Math.round((c.completed / c.started) * 100) : 0}% completion</span>
                  </div>
                  <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#23864f] rounded-full"
                      style={{ width: `${c.started > 0 ? (c.completed / c.started) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Share Analytics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Share2 className="w-5 h-5 text-[#23864f]" /> Share Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            {shares.total === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Share2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No shares yet</p>
                <p className="text-xs mt-1">Shares will appear here as users share certificates</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">By Platform</p>
                  <div className="space-y-2">
                    {Object.entries(shares.byPlatform)
                      .sort(([, a], [, b]) => b - a)
                      .map(([platform, count]) => (
                        <div key={platform} className="flex items-center gap-3">
                          <div className={`w-3 h-3 rounded-full ${PLATFORM_COLORS[platform] || 'bg-gray-400'}`} />
                          <span className="text-sm text-gray-700 flex-1">{PLATFORM_LABELS[platform] || platform}</span>
                          <span className="text-sm font-semibold text-gray-900">{count}</span>
                          <span className="text-xs text-gray-400 w-10 text-right">
                            {Math.round((count / shares.total) * 100)}%
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">By Content Type</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(shares.byType).map(([type, count]) => (
                      <Badge key={type} variant="secondary" className="text-xs">
                        {type.replace(/_/g, ' ')}: {count}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Referral Tracking */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#23864f]" /> Referral Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-gray-50 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-gray-900">{referrals.total}</p>
              <p className="text-xs text-gray-500">Total Referrals</p>
            </div>
            <div className="bg-green-50 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-green-700">{referrals.converted}</p>
              <p className="text-xs text-gray-500">Converted (Signed Up)</p>
            </div>
            <div className="bg-violet-50 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-violet-700">{referralConversion}%</p>
              <p className="text-xs text-gray-500">Conversion Rate</p>
            </div>
          </div>

          {referrals.topReferrers.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">Top Referrers</p>
              <div className="space-y-2">
                {referrals.topReferrers.map((r, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <div className="w-8 h-8 rounded-full bg-[#23864f] text-white flex items-center justify-center text-sm font-bold">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{r.name}</p>
                      <p className="text-xs text-gray-500 truncate">{r.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">{r.converted} converted</p>
                      <p className="text-xs text-gray-500">{r.count} referred</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {referrals.total === 0 && (
            <div className="text-center py-6 text-gray-400">
              <UserPlus className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No referrals yet</p>
              <p className="text-xs mt-1">Referrals will appear as users share their referral links</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">No activity yet</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {recentActivity.map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                    item.type === 'share' ? 'bg-purple-100' : 'bg-green-100'
                  }`}>
                    {item.type === 'share'
                      ? <Share2 className="w-3.5 h-3.5 text-purple-600" />
                      : <UserPlus className="w-3.5 h-3.5 text-green-600" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">
                      {item.type === 'share'
                        ? <>Shared <strong>{item.entityTitle || 'certificate'}</strong> on {PLATFORM_LABELS[item.platform || ''] || item.platform}</>
                        : <><strong>{item.referrerName}</strong> referred <strong>{item.referredName}</strong>{item.converted ? ' ✓' : ''}</>
                      }
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
