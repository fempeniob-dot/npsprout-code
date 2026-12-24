'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Star, RefreshCw, MapPin, Sparkles, CheckCircle2, AlertTriangle,
  ArrowRight, Loader2, ExternalLink, ChevronDown, ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface ActionItem {
  id: string;
  label: string;
  description: string;
  urgency: 'low' | 'medium' | 'high';
  ctaUrl: string;
  ctaLabel: string;
  completed: boolean;
}

interface PTHealthData {
  ptHealthScore: number;
  freshnessStatus: 'fresh' | 'aging' | 'stale' | 'unknown';
  daysSinceRefresh: number | null;
  seasonal: { theme: string; emoji: string; angle: string };
  hasSeasonalRefresh: boolean;
  zipRotationDue: boolean;
  daysSinceZipRotation: number | null;
  zips: { slot1: string | null; slot2: string | null; office: string | null };
  ptProfileUrl: string | null;
  courseCompleted: boolean;
  courseStarted: boolean;
  actionItems: ActionItem[];
}

const FRESHNESS_CONFIG = {
  fresh: { color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800', ringColor: '#10b981', label: 'Fresh' },
  aging: { color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800', ringColor: '#f59e0b', label: 'Aging' },
  stale: { color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950/30', border: 'border-red-200 dark:border-red-800', ringColor: '#ef4444', label: 'Stale' },
  unknown: { color: 'text-gray-500', bg: 'bg-gray-50 dark:bg-gray-900/30', border: 'border-gray-200 dark:border-gray-800', ringColor: '#9ca3af', label: 'Not Set' },
};

const URGENCY_STYLES = {
  high: 'border-l-red-500 bg-red-50/50 dark:bg-red-950/20',
  medium: 'border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20',
  low: 'border-l-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20',
};

export function PTHealthCard() {
  const [data, setData] = useState<PTHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/pt-automation');
      if (res.ok) {
        const result = await res.json();
        setData(result);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <Card className="border border-border/50">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Loading PT status...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const freshConfig = FRESHNESS_CONFIG[data.freshnessStatus];
  const pendingActions = data.actionItems.filter(a => !a.completed);
  const completedActions = data.actionItems.filter(a => a.completed);
  const scoreColor = data.ptHealthScore >= 70 ? '#10b981' : data.ptHealthScore >= 40 ? '#f59e0b' : '#ef4444';

  // SVG mini ring for health score
  const ringSize = 52;
  const ringStroke = 5;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (data.ptHealthScore / 100) * ringCircumference;

  return (
    <Card className={`border ${freshConfig.border} overflow-hidden transition-all`}>
      <CardContent className="p-0">
        {/* Header */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full p-4 flex items-center gap-3 hover:bg-accent/30 transition-colors text-left"
        >
          {/* Health Score Ring */}
          <div className="relative flex-shrink-0">
            <svg width={ringSize} height={ringSize} className="-rotate-90">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth={ringStroke}
                className="text-muted/20"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={scoreColor}
                strokeWidth={ringStroke}
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-bold" style={{ color: scoreColor }}>{data.ptHealthScore}</span>
            </div>
          </div>

          {/* Title + Status */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-[#23864f]" />
              <h3 className="font-semibold text-sm">PT Health</h3>
              <Badge
                variant="outline"
                className={`text-[10px] px-1.5 py-0 ${freshConfig.color} border-current`}
              >
                {freshConfig.label}
              </Badge>
              {pendingActions.length > 0 && (
                <Badge className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-800 border-amber-200">
                  {pendingActions.length} action{pendingActions.length !== 1 ? 's' : ''}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {data.freshnessStatus === 'fresh'
                ? `Updated ${data.daysSinceRefresh}d ago • ${data.seasonal.emoji} ${data.seasonal.theme}`
                : data.freshnessStatus === 'aging'
                ? `${data.daysSinceRefresh}d since refresh — update soon`
                : data.freshnessStatus === 'stale'
                ? `${data.daysSinceRefresh}d old — refresh urgently`
                : `${data.seasonal.emoji} ${data.seasonal.theme} — set up your profile`
              }
            </p>
          </div>

          {/* Expand toggle */}
          <div className="flex-shrink-0 text-muted-foreground">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {/* Expanded Actions Panel */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 space-y-2">
                {/* Score breakdown bar */}
                <div className="flex items-center gap-2 mb-3">
                  <Progress value={data.ptHealthScore} className="h-1.5 flex-1" />
                  <span className="text-[10px] font-mono text-muted-foreground">{data.ptHealthScore}/100</span>
                </div>

                {/* Pending action items */}
                {pendingActions.map((action) => (
                  <motion.div
                    key={action.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex items-start gap-3 p-3 rounded-lg border-l-3 ${URGENCY_STYLES[action.urgency]}`}
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      {action.urgency === 'high' ? (
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                      ) : action.urgency === 'medium' ? (
                        <RefreshCw className="w-4 h-4 text-amber-500" />
                      ) : (
                        <MapPin className="w-4 h-4 text-emerald-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{action.label}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{action.description}</p>
                    </div>
                    <Link href={action.ctaUrl}>
                      <Button size="sm" variant="outline" className="h-7 text-[10px] px-2 flex-shrink-0">
                        {action.ctaLabel} <ArrowRight className="w-3 h-3 ml-1" />
                      </Button>
                    </Link>
                  </motion.div>
                ))}

                {/* Completed items (collapsed) */}
                {completedActions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {completedActions.map((action) => (
                      <div key={action.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/30">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                        <span className="text-[10px] text-muted-foreground flex-1">{action.label}</span>
                        <Link href={action.ctaUrl}>
                          <span className="text-[10px] text-primary hover:underline cursor-pointer">{action.ctaLabel}</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick links footer */}
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <Link href="/psych-today" className="text-[10px] text-primary hover:underline flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Open PT Optimizer
                  </Link>
                  {data.ptProfileUrl && (
                    <a
                      href={data.ptProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> View on PT
                    </a>
                  )}
                </div>

                {/* Course CTA if not started */}
                {!data.courseCompleted && !data.courseStarted && (
                  <div className="p-3 rounded-lg bg-[#23864f]/5 border border-[#23864f]/10">
                    <div className="flex items-start gap-2">
                      <Star className="w-4 h-4 text-[#23864f] flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-[#23864f]">Unlock PT Optimizer</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          Complete the Psychology Today course to unlock the full optimizer toolkit.
                        </p>
                        <Link href="/academy/psychology-today">
                          <Button size="sm" className="mt-2 h-7 text-[10px] bg-[#23864f] hover:bg-[#23864f]/90">
                            Start Course <ArrowRight className="w-3 h-3 ml-1" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
