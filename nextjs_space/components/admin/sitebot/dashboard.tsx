'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, CheckSquare, Clock, Users, Activity } from 'lucide-react';
import { FadeIn, Stagger, StaggerItem } from '@/components/ui/animate';
import { SafeDate } from '@/components/safe-format';
import { SubmissionDigest } from './digest';

interface DashboardStats {
  postsThisWeek: number;
  tasksDoneToday: number;
  pendingTasks: number;
  clients: number;
  activeListings: number;
  nextScheduledPost: string | null;
  recentActivity: Array<{ id: string; type: string; message: string; createdAt: string }>;
}

export function SiteBotDashboard({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/sitebot/dashboard')
      .then((r) => r.json())
      .then((d: DashboardStats) => setStats(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6"><div className="h-16 bg-muted rounded" /></CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statCards = [
    { label: 'Posts This Week', value: stats?.postsThisWeek ?? 0, icon: FileText, color: 'text-blue-500' },
    { label: 'Tasks Done Today', value: stats?.tasksDoneToday ?? 0, icon: CheckSquare, color: 'text-green-500' },
    { label: 'Pending Tasks', value: stats?.pendingTasks ?? 0, icon: Clock, color: 'text-amber-500' },
    { label: 'Clients', value: stats?.clients ?? 0, icon: Users, color: 'text-purple-500' },
  ];

  return (
    <div className="space-y-8">
      <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" staggerDelay={0.08}>
        {statCards.map((s, i) => (
          <StaggerItem key={i}>
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium">{s.label}</p>
                    <p className="text-3xl font-bold tracking-tight mt-1">{s.value}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-lg bg-muted flex items-center justify-center ${s.color}`}>
                    <s.icon className="w-5 h-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>

      {stats?.nextScheduledPost && (
        <FadeIn>
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-5 flex items-center gap-3">
              <Clock className="w-5 h-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Next Scheduled Post</p>
                <p className="text-xs text-muted-foreground">
                  <SafeDate date={stats.nextScheduledPost} options={{ dateStyle: 'medium', timeStyle: 'short' }} />
                </p>
              </div>
            </CardContent>
          </Card>
        </FadeIn>
      )}

      <SubmissionDigest onOpenListings={() => onNavigate('listings')} />

      <FadeIn delay={0.2}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="w-4 h-4" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(stats?.recentActivity?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No activity yet. Start by creating a post or task!</p>
            ) : (
              <div className="space-y-3">
                {stats?.recentActivity?.map((a) => (
                  <div key={a.id} className="flex items-start gap-3 text-sm">
                    <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-foreground">{a.message}</p>
                      <p className="text-xs text-muted-foreground">
                        <SafeDate date={a.createdAt} options={{ dateStyle: 'medium', timeStyle: 'short' }} />
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </FadeIn>
    </div>
  );
}
