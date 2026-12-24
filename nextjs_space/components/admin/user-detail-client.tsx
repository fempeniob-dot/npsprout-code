'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft, User, Mail, MapPin, Calendar, Flame, BookOpen,
  Users, FileText, Trophy, TrendingUp, Activity, Crown, Shield,
  Clock, CheckCircle2, XCircle, AlertTriangle
} from 'lucide-react';
import { LIFECYCLE_CONFIG } from '@/lib/health-score';
import { toast } from 'sonner';
import { MemberLoginButton } from '@/components/admin/member-login-button';

interface UserDetail {
  user: any;
  health: any;
  counts: any;
  timeline: any[];
  courses: any[];
  milestones: any[];
  snapshots: any[];
  reengagementEmails: any[];
  referralPipeline: any[];
  contentByPlatform: any[];
  activityByDay: Record<string, number>;
}

function ScoreRing({ score, size = 100 }: { score: number; size?: number }) {
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 70 ? '#22c55e' : score >= 40 ? '#eab308' : '#ef4444';

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="#e5e7eb" strokeWidth="8" />
        <circle
          cx={size/2} cy={size/2} r={radius} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-2xl font-bold" style={{ color }}>{score}</span>
      </div>
    </div>
  );
}

function ScoreBreakdown({ health }: { health: any }) {
  const metrics = [
    { label: 'Login Recency', value: health.loginRecency, max: 20 },
    { label: 'Streak', value: health.streakStrength, max: 15 },
    { label: 'Courses', value: health.courseVelocity, max: 15 },
    { label: 'Referrals', value: health.referralActivity, max: 15 },
    { label: 'Feature Breadth', value: health.featureBreadth, max: 15 },
    { label: 'Content', value: health.contentGeneration, max: 10 },
    { label: 'Profile', value: health.profileCompleteness, max: 10 },
  ];

  return (
    <div className="space-y-2">
      {metrics.map(m => (
        <div key={m.label} className="flex items-center gap-3">
          <span className="text-xs text-gray-500 w-28 shrink-0">{m.label}</span>
          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-[#23864f] transition-all"
              style={{ width: `${(m.value / m.max) * 100}%` }}
            />
          </div>
          <span className="text-xs font-mono w-10 text-right">{m.value}/{m.max}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminUserDetailClient({ userId, embedded = false }: { userId: string; embedded?: boolean }) {
  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/users/${userId}`)
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [userId]);

  const handleRoleChange = async (newRole: string) => {
    const res = await fetch('/api/admin/users', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role: newRole }),
    });
    if (res.ok) {
      toast.success(`Role updated to ${newRole}`);
      setData(prev => prev ? { ...prev, user: { ...prev.user, role: newRole } } : prev);
    }
  };

  const handlePlanChange = async (newPlan: string) => {
    const res = await fetch('/api/admin/users', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, plan: newPlan }),
    });
    if (res.ok) {
      toast.success(`Plan updated to ${newPlan}`);
      setData(prev => prev ? { ...prev, user: { ...prev.user, plan: newPlan } } : prev);
    }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading user data...</div>;
  if (!data?.user) return <div className="py-20 text-center text-gray-400">User not found</div>;

  const { user, health, counts, timeline, courses, milestones, referralPipeline, contentByPlatform } = data;
  const lifecycleCfg = LIFECYCLE_CONFIG[health.lifecycle as keyof typeof LIFECYCLE_CONFIG] || LIFECYCLE_CONFIG.new;

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      {!embedded && (
        <div className="flex items-center gap-3">
          <Link href="/admin/people?tab=health">
            <Button variant="ghost" size="sm" className="min-h-[44px]"><ArrowLeft className="h-4 w-4 mr-1" aria-hidden="true" /> Back to People</Button>
          </Link>
        </div>
      )}

      {/* User Profile Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-start gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-gray-900">{user.name || 'Unknown'}</h2>
                  {user.role === 'admin' && <Badge className="bg-[#23864f]"><Shield className="h-3 w-3 mr-1" />Admin</Badge>}
                  {user.plan === 'pro' && <Badge className="bg-amber-500"><Crown className="h-3 w-3 mr-1" />Pro</Badge>}
                </div>
                <div className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                  <Mail className="h-3.5 w-3.5" /> {user.email}
                </div>
                {user.practiceProfile?.practiceName && (
                  <div className="text-sm text-gray-500 mt-0.5">{user.practiceProfile.practiceName}</div>
                )}
                {user.practiceProfile?.zipCode && (
                  <div className="flex items-center gap-1 text-sm text-gray-500 mt-0.5">
                    <MapPin className="h-3.5 w-3.5" /> {user.practiceProfile.zipCode}
                  </div>
                )}
                <div className="flex flex-wrap gap-4 mt-4 text-xs text-gray-500">
                  <div className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Joined {new Date(user.createdAt).toLocaleDateString()}</div>
                  <div className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Last active {user.lastActiveAt ? new Date(user.lastActiveAt).toLocaleString() : 'Never'}</div>
                  <div>Source: {user.signupSource}</div>
                  <div>Onboarding: {user.onboardingStage}</div>
                </div>

                {user.role === 'user' && <div className="mt-4"><MemberLoginButton userId={user.id} name={user.name || 'this member'} /></div>}

                {/* Admin actions */}
                <div className="flex gap-3 mt-4">
                  <select
                    value={user.role}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="border rounded px-2 py-1 text-xs"
                  >
                    <option value="user">Role: User</option>
                    <option value="admin">Role: Admin</option>
                  </select>
                  <select
                    value={user.plan}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    className="border rounded px-2 py-1 text-xs"
                  >
                    <option value="free">Plan: Free</option>
                    <option value="pro">Plan: Pro</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col items-center">
                <ScoreRing score={health.total} />
                <span className="text-xs font-medium mt-1" style={{ color: lifecycleCfg.color }}>
                  {lifecycleCfg.icon} {lifecycleCfg.label}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Health Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ScoreBreakdown health={health} />
          </CardContent>
        </Card>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Streak', value: `${counts.actionLogs > 0 ? timeline.filter((t: any) => t.completed).length > 0 ? '✓' : '0' : '0'}d`, icon: Flame, color: '#f97316' },
          { label: 'Courses', value: courses.filter((c: any) => c.completedAt).length, icon: BookOpen, color: '#3b82f6' },
          { label: 'Referrals', value: counts.referralContacts, icon: Users, color: '#4bb27a' },
          { label: 'Content', value: counts.generatedContent, icon: FileText, color: '#06b6d4' },
          { label: 'Actions', value: counts.actionLogs, icon: Activity, color: '#22c55e' },
          { label: 'Milestones', value: counts.milestones, icon: Trophy, color: '#eab308' },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2">
                <stat.icon className="h-4 w-4" style={{ color: stat.color }} />
                <span className="text-xs text-gray-500">{stat.label}</span>
              </div>
              <div className="text-xl font-bold mt-1">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Course Progress */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#23864f]" /> Course Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            {courses.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No courses started</p>
            ) : (
              <div className="space-y-3">
                {courses.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {c.completedAt
                        ? <CheckCircle2 className="h-4 w-4 text-green-500" />
                        : <Clock className="h-4 w-4 text-gray-400" />
                      }
                      <span>{c.course?.title || 'Unknown'}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      {c.completedAt
                        ? `Completed ${new Date(c.completedAt).toLocaleDateString()}`
                        : `${c.progress || 0}% complete`
                      }
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Referral Pipeline */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Users className="h-4 w-4 text-[#23864f]" /> Referral Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            {referralPipeline.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No referral contacts</p>
            ) : (
              <div className="space-y-2">
                {referralPipeline.map((stage: any) => (
                  <div key={stage.stage} className="flex items-center justify-between">
                    <span className="text-sm capitalize">{stage.stage?.replace(/_/g, ' ')}</span>
                    <Badge variant="outline">{stage._count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Milestones */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" /> Milestones
            </CardTitle>
          </CardHeader>
          <CardContent>
            {milestones.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No milestones yet</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {milestones.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{m.milestone?.replace(/_/g, ' ')}</span>
                    <span className="text-xs text-gray-500">{new Date(m.achievedAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Content Generated */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#23864f]" /> Content Generated
            </CardTitle>
          </CardHeader>
          <CardContent>
            {contentByPlatform.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No content generated</p>
            ) : (
              <div className="space-y-2">
                {contentByPlatform.map((c: any) => (
                  <div key={c.platform} className="flex items-center justify-between">
                    <span className="text-sm capitalize">{c.platform?.replace(/_/g, ' ')}</span>
                    <Badge variant="outline">{c._count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity Timeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#23864f]" /> Recent Activity (Last 60 Actions)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className="text-sm text-gray-400 py-4">No activity recorded</p>
          ) : (
            <div className="space-y-1 max-h-96 overflow-y-auto">
              {timeline.map((action: any) => (
                <div key={action.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                  {action.completed
                    ? <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    : <XCircle className="h-4 w-4 text-gray-300 shrink-0" />
                  }
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{action.title || action.actionType}</div>
                    <div className="text-xs text-gray-400">{action.category}</div>
                  </div>
                  <div className="text-xs text-gray-400 shrink-0">
                    {new Date(action.createdAt).toLocaleDateString()}
                  </div>
                  {action.points > 0 && (
                    <Badge variant="outline" className="text-xs shrink-0">+{action.points}pts</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
