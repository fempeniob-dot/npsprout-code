'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Star, Loader2, Sparkles, Lightbulb, Trophy, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface Recommendation {
  specialty: string;
  rank: number;
  reason: string;
}

export function SpecialtyAdvisor() {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ recommended: Recommendation[]; considerations: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai-automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'specialty_advisor' }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      if (data?.result?.error === 'no_specialties') {
        setError(data.result.message);
      } else {
        setResult(data?.result || null);
        toast.success('Specialty analysis complete!');
      }
    } catch {
      toast.error('Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const RANK_COLORS = ['text-amber-500', 'text-slate-400', 'text-amber-700'];
  const RANK_LABELS = ['Gold Star', 'Silver Star', 'Bronze Star'];

  return (
    <Card>
      <CardHeader className="pb-3 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-yellow-100 dark:bg-yellow-900/40 rounded-lg">
              <Star className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <CardTitle className="text-base">⭐ Star 3 Specialty Advisor</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                AI recommends which 3 specialties to highlight on your PT profile for maximum patient inquiries.
              </CardDescription>
            </div>
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </CardHeader>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CardContent className="space-y-4 pt-0">
              {!result && !error && (
                <Button
                  onClick={analyze}
                  disabled={loading}
                  className="w-full bg-yellow-600 hover:bg-yellow-700 text-white"
                >
                  {loading ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing your specialties...</>
                  ) : (
                    <><Sparkles className="w-4 h-4 mr-2" /> Analyze My Specialties</>
                  )}
                </Button>
              )}

              {error && (
                <div className="text-center p-4 text-sm text-muted-foreground">
                  {error}
                </div>
              )}

              {result && result.recommended.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Recommended Stars</p>
                  {result.recommended.map((rec, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/20">
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <Trophy className={`w-5 h-5 ${RANK_COLORS[i] || 'text-muted-foreground'}`} />
                        <span className="text-xs font-medium text-muted-foreground">#{rec.rank}</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold">{rec.specialty}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{rec.reason}</p>
                      </div>
                    </div>
                  ))}

                  {result.considerations && (
                    <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <Lightbulb className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-blue-800 dark:text-blue-300">{result.considerations}</p>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setResult(null); analyze(); }}
                    className="w-full"
                  >
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Re-Analyze
                  </Button>
                </div>
              )}
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
