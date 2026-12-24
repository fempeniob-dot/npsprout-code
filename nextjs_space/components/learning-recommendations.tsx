'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Target, Zap, Lightbulb, ArrowRight, X, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Recommendation {
  id: string;
  recType: string;
  targetId: string | null;
  targetLabel: string;
  reason: string;
  score: number;
  source: string;
  metadata: string | null;
  status: string;
}

const TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; badge: string }> = {
  course: { icon: BookOpen, color: 'text-blue-600', badge: 'Course' },
  feature: { icon: Lightbulb, color: 'text-purple-600', badge: 'Feature' },
  action: { icon: Target, color: 'text-amber-600', badge: 'Action' },
  quick_win: { icon: Zap, color: 'text-green-600', badge: 'Quick Win' },
  reengagement: { icon: RefreshCw, color: 'text-red-600', badge: 'Get Active' },
};

export function LearningRecommendations({ compact = false }: { compact?: boolean }) {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const fetchRecs = useCallback(async () => {
    try {
      const res = await fetch('/api/recommendations');
      if (res.ok) {
        const data = await res.json();
        setRecs(data.recommendations || []);
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => { fetchRecs(); }, [fetchRecs]);

  const generateRecs = async () => {
    setLoading(true);
    try {
      await fetch('/api/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      await fetchRecs();
    } catch { /* silent */ }
    setLoading(false);
  };

  const handleDismiss = async (recId: string) => {
    setRecs(prev => prev.filter(r => r.id !== recId));
    try {
      await fetch('/api/recommendations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recId, action: 'dismiss' }),
      });
    } catch { /* silent */ }
  };

  const handleAction = async (rec: Recommendation) => {
    try {
      await fetch('/api/recommendations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recId: rec.id, action: 'complete' }),
      });
    } catch { /* silent */ }

    // Navigate based on type
    let url = '';
    if (rec.metadata) {
      try { url = JSON.parse(rec.metadata).url || ''; } catch { /* */ }
    }
    if (!url) {
      if (rec.recType === 'course') url = `/learning/${rec.targetId}`;
      else if (rec.recType === 'feature') url = `/${rec.targetId}`;
      else url = '/dashboard';
    }
    router.push(url);
    setRecs(prev => prev.filter(r => r.id !== rec.id));
  };

  if (recs.length === 0 && !loading) {
    if (compact) return null;
    return (
      <Card className="border-dashed">
        <CardContent className="p-4 text-center">
          <p className="text-sm text-muted-foreground mb-2">No active recommendations</p>
          <Button variant="outline" size="sm" onClick={generateRecs} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Generate Recommendations
          </Button>
        </CardContent>
      </Card>
    );
  }

  const displayed = compact ? recs.slice(0, 3) : recs;

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-foreground">Recommended For You</h3>
          <Button variant="ghost" size="sm" onClick={generateRecs} disabled={loading} className="h-7 text-xs">
            <RefreshCw className={`w-3 h-3 mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      )}
      {displayed.map(rec => {
        const config = TYPE_CONFIG[rec.recType] || TYPE_CONFIG.action;
        const Icon = config.icon;
        return (
          <div
            key={rec.id}
            className="group flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
          >
            <div className={`flex-shrink-0 mt-0.5 ${config.color}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground truncate">{rec.targetLabel}</p>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{config.badge}</Badge>
                {rec.source === 'health_score' && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-700">⚡ Score-Based</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{rec.reason}</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleAction(rec)}
                className="mt-1.5 h-6 px-2 text-xs"
              >
                Let&apos;s Go <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </div>
            <button
              onClick={() => handleDismiss(rec.id)}
              className="flex-shrink-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground p-1 rounded transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
