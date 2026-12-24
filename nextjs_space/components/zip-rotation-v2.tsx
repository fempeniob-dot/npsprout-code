'use client';
import { ZipSelect } from '@/components/address-cascade';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  MapPin, RefreshCw, TrendingUp, Info, Clock, ChevronDown, ChevronUp,
  Brain, Pill, Shield, DollarSign, Users, ClipboardList, Star,
  Loader2, AlertCircle, CheckCircle2, Sparkles, ArrowRight, HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import type { DemandSignal } from '@/lib/demand-score';
import { LocationExplorer } from './location-explorer';
import { useNow } from '@/hooks/use-now';

interface ListingAreaData {
  officeZip: string | null;
  listingArea1Zip: string | null;
  listingArea2Zip: string | null;
  rotationCadenceDays: number;
  lastListingAreaChangedAt: string | null;
  hasProfile: boolean;
}

interface DemandResult {
  zipCode: string;
  demandScore: { total: number; signals: DemandSignal[]; whySentence: string };
  marketData: any;
}

interface Recommendation {
  zipCode: string;
  isOfficeZip: boolean;
  demandScore: { total: number; signals: DemandSignal[]; whySentence: string };
  opportunityScore: { total: number; demandScore: number; competitionFactor: number; insuranceFit: number; incomeFit: number; shortageBonus: number };
  marketData: any;
}

const SIGNAL_ICONS: Record<string, React.ReactNode> = {
  brain: <Brain className="w-4 h-4" />,
  pill: <Pill className="w-4 h-4" />,
  shield: <Shield className="w-4 h-4" />,
  dollar: <DollarSign className="w-4 h-4" />,
  users: <Users className="w-4 h-4" />,
  clipboard: <ClipboardList className="w-4 h-4" />,
};

function ratingColor(r: string): string {
  switch (r) {
    case 'high': return 'text-emerald-600 dark:text-emerald-400';
    case 'above_avg': return 'text-green-600 dark:text-green-400';
    case 'average': return 'text-yellow-600 dark:text-yellow-400';
    case 'below_avg': return 'text-orange-600 dark:text-orange-400';
    case 'low': return 'text-red-600 dark:text-red-400';
    default: return 'text-muted-foreground';
  }
}

function ratingBg(r: string): string {
  switch (r) {
    case 'high': return 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800';
    case 'above_avg': return 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800';
    case 'average': return 'bg-yellow-50 dark:bg-yellow-950/30 border-yellow-200 dark:border-yellow-800';
    case 'below_avg': return 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800';
    case 'low': return 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800';
    default: return 'bg-muted/30 border-muted';
  }
}

function ratingLabel(r: string): string {
  switch (r) {
    case 'high': return 'High';
    case 'above_avg': return 'Above Avg';
    case 'average': return 'Average';
    case 'below_avg': return 'Below Avg';
    case 'low': return 'Low';
    default: return 'N/A';
  }
}

function scoreColor(score: number): string {
  if (score >= 75) return '#22c55e';
  if (score >= 55) return '#84cc16';
  if (score >= 40) return '#f59e0b';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}

function DemandSignalCard({ signal }: { signal: DemandSignal }) {
  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${ratingBg(signal.rating)}`}>
      <div className={`${ratingColor(signal.rating)}`}>
        {SIGNAL_ICONS[signal.icon] ?? <Info className="w-4 h-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">{signal.label}</span>
          <span className={`text-sm font-bold ${ratingColor(signal.rating)}`}>{signal.value}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-xs text-muted-foreground truncate">{signal.description}</span>
          <Badge variant="outline" className={`text-[10px] ml-2 ${ratingColor(signal.rating)}`}>
            {ratingLabel(signal.rating)}
          </Badge>
        </div>
      </div>
    </div>
  );
}

function DemandScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (score / 100) * circumference;
  const color = scoreColor(score);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference - filled}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold" style={{ color }}>{score}</span>
        <span className="text-[9px] text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

function AboutScoreTooltip() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button onClick={() => setOpen(!open)} className="text-muted-foreground hover:text-foreground transition-colors">
        <HelpCircle className="w-4 h-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}
            className="absolute z-50 right-0 top-6 w-80 p-4 bg-popover border rounded-lg shadow-lg text-sm"
          >
            <h5 className="font-semibold mb-2">About This Score</h5>
            <p className="text-muted-foreground mb-2">
              The Demand Score measures market demand for private-practice psychiatric NP services, weighted by 6 data-backed signals.
            </p>
            <p className="text-muted-foreground mb-2">
              <strong>Why we don't count veterans or uninsured:</strong> Veterans primarily access free care through the VA. Uninsured populations typically can't afford private psychiatric services. While these populations have real mental health needs, they don't predict demand for YOUR private practice.
            </p>
            <p className="text-xs text-muted-foreground">
              Sources: CDC PLACES, Census ACS, HRSA HPSA, NPPES
            </p>
            <button onClick={() => setOpen(false)} className="mt-2 text-xs text-primary hover:underline">Close</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ListingAreaSlot({
  slot, label, zipCode, onZipChange, demandData, isAutomatic, isLoading,
}: {
  slot: number; label: string; zipCode: string; onZipChange: (zip: string) => void;
  demandData: DemandResult | null; isAutomatic?: boolean; isLoading?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [tempZip, setTempZip] = useState(zipCode);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => { setTempZip(zipCode); }, [zipCode]);

  const handleSave = () => {
    if (tempZip && /^\d{5}$/.test(tempZip.trim())) {
      onZipChange(tempZip.trim());
      setEditing(false);
    } else {
      toast.error('Enter a valid 5-digit ZIP');
    }
  };

  return (
    <Card className={`relative overflow-hidden ${isAutomatic ? 'border-primary/30' : ''}`}>
      {isAutomatic && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-primary" />
      )}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <CardTitle className="text-sm">{label}</CardTitle>
            {isAutomatic && <Badge variant="secondary" className="text-[10px]">Auto</Badge>}
          </div>
          {demandData && (
            <DemandScoreRing score={demandData.demandScore.total} size={52} />
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {editing ? (
          <div className="flex gap-2">
            <ZipSelect value={tempZip} onChange={setTempZip} className="min-w-0 flex-1" />
            <Button size="sm" onClick={handleSave}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setTempZip(zipCode); }}>Cancel</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="font-mono text-lg font-bold">{zipCode || 'Not set'}</span>
            {!isAutomatic && (
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                {zipCode ? 'Change' : 'Set ZIP'}
              </Button>
            )}
          </div>
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading demand data...
          </div>
        )}

        {demandData && (
          <>
            <p className="text-xs text-muted-foreground italic">{demandData.demandScore.whySentence}</p>
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? 'Hide signals' : 'View all demand signals'}
            </button>
            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                  className="space-y-2 overflow-hidden"
                >
                  {demandData.demandScore.signals.map((sig, i) => (
                    <DemandSignalCard key={i} signal={sig} />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ZipRotationV2() {
  const now = useNow();
  const [areas, setAreas] = useState<ListingAreaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [demandLoading, setDemandLoading] = useState(false);
  const [demandData, setDemandData] = useState<Record<string, DemandResult>>({});
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const [cadence, setCadence] = useState(30);
  const [saving, setSaving] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [expandedRec, setExpandedRec] = useState<string | null>(null);

  // Fetch current listing areas
  const fetchAreas = useCallback(async () => {
    try {
      const res = await fetch('/api/listing-areas');
      if (res.ok) {
        const data = await res.json();
        setAreas(data);
        setCadence(data.rotationCadenceDays ?? 30);
      }
    } catch (e) {
      console.error('Failed to fetch listing areas:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAreas(); }, [fetchAreas]);

  // Fetch demand data for current areas
  const fetchDemandForAreas = useCallback(async () => {
    if (!areas) return;
    const zips = [areas.officeZip, areas.listingArea1Zip, areas.listingArea2Zip].filter(Boolean) as string[];
    if (!zips.length) return;

    setDemandLoading(true);
    try {
      const res = await fetch('/api/market-intelligence/demand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zipCodes: zips }),
      });
      if (res.ok) {
        const data = await res.json();
        const map: Record<string, DemandResult> = {};
        for (const r of data.results) {
          map[r.zipCode] = r;
        }
        setDemandData(map);
      }
    } catch (e) {
      console.error('Failed to fetch demand data:', e);
    } finally {
      setDemandLoading(false);
    }
  }, [areas]);

  useEffect(() => {
    if (areas && (areas.officeZip || areas.listingArea1Zip || areas.listingArea2Zip)) {
      fetchDemandForAreas();
    }
  }, [areas?.officeZip, areas?.listingArea1Zip, areas?.listingArea2Zip, fetchDemandForAreas]);

  // Fetch recommendations
  const officeZip = areas?.officeZip;
  const fetchRecommendations = useCallback(async () => {
    if (!officeZip) return;
    setRecsLoading(true);
    try {
      const res = await fetch('/api/market-intelligence/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officeZip }),
      });
      if (res.ok) {
        const data = await res.json();
        setRecommendations(data.recommendations ?? []);
      }
    } catch (e) {
      console.error('Failed to fetch recommendations:', e);
    } finally {
      setRecsLoading(false);
    }
  }, [officeZip]);

  // Update listing area
  const updateArea = async (field: string, value: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/listing-areas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });
      if (res.ok) {
        toast.success('Listing area updated');
        await fetchAreas();
      } else {
        const err = await res.json();
        toast.error(err.error ?? 'Update failed');
      }
    } catch (e) {
      toast.error('Failed to update');
    } finally {
      setSaving(false);
    }
  };

  // Update cadence
  const updateCadence = async (days: number) => {
    setCadence(days);
    try {
      const res = await fetch('/api/listing-areas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotationCadenceDays: days }),
      });
      if (res.ok) {
        toast.success(`Review cadence set to ${days} days`);
      }
    } catch (e) {
      toast.error('Failed to update cadence');
    }
  };

  // Days since last change
  const daysSinceChange = areas?.lastListingAreaChangedAt
    ? Math.floor((now - new Date(areas.lastListingAreaChangedAt).getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const isOverdue = daysSinceChange !== null && daysSinceChange >= cadence;
  const cadenceProgress = daysSinceChange !== null ? Math.min(100, (daysSinceChange / cadence) * 100) : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <MapPin className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-semibold">Your Listing Areas</h3>
          <AboutScoreTooltip />
        </div>
        <p className="text-sm text-muted-foreground">
          Psychology Today gives you 1 automatic listing area (your office) + 2 choosable areas.
          Choose areas with high demand and low competition for your specialties.
        </p>
      </div>

      {/* Review Cadence Card */}
      <Card className={`${isOverdue ? 'border-amber-300 bg-amber-50/50 dark:bg-amber-950/20' : ''}`}>
        <CardContent className="pt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Review Cadence</span>
            </div>
            <div className="flex gap-1">
              {[30, 60, 90].map(d => (
                <Button
                  key={d}
                  size="sm"
                  variant={cadence === d ? 'default' : 'outline'}
                  className="text-xs h-7 px-3"
                  onClick={() => updateCadence(d)}
                >
                  {d}d
                </Button>
              ))}
            </div>
          </div>
          {daysSinceChange !== null ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{daysSinceChange} days since last change</span>
                <span>Review at {cadence} days</span>
              </div>
              <Progress value={cadenceProgress} className="h-2" />
              {isOverdue && (
                <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3 h-3" /> Time to review your listing areas. Evaluate performance before making changes.
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Set your listing areas to start tracking your review schedule.</p>
          )}
        </CardContent>
      </Card>

      {/* 3-Slot Model */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ListingAreaSlot
          slot={0}
          label="Office Area (Auto)"
          zipCode={areas?.officeZip ?? ''}
          onZipChange={(zip) => updateArea('officeZip', zip)}
          demandData={areas?.officeZip ? demandData[areas.officeZip] ?? null : null}
          isAutomatic
          isLoading={demandLoading && !!areas?.officeZip}
        />
        <ListingAreaSlot
          slot={1}
          label="Listing Area 1"
          zipCode={areas?.listingArea1Zip ?? ''}
          onZipChange={(zip) => updateArea('listingArea1Zip', zip)}
          demandData={areas?.listingArea1Zip ? demandData[areas.listingArea1Zip] ?? null : null}
          isLoading={demandLoading && !!areas?.listingArea1Zip}
        />
        <ListingAreaSlot
          slot={2}
          label="Listing Area 2"
          zipCode={areas?.listingArea2Zip ?? ''}
          onZipChange={(zip) => updateArea('listingArea2Zip', zip)}
          demandData={areas?.listingArea2Zip ? demandData[areas.listingArea2Zip] ?? null : null}
          isLoading={demandLoading && !!areas?.listingArea2Zip}
        />
      </div>

      {/* Recommendations */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> Area Recommendations
              </CardTitle>
              <CardDescription>
                Nearby areas ranked by opportunity score. Based on demand data near your office ZIP.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchRecommendations}
              disabled={recsLoading || !areas?.officeZip}
            >
              {recsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span className="ml-1 hidden sm:inline">{recsLoading ? 'Loading...' : 'Refresh'}</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!areas?.officeZip ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Set your office ZIP above to get area recommendations.
            </p>
          ) : recommendations.length === 0 && !recsLoading ? (
            <div className="text-center py-6">
              <p className="text-sm text-muted-foreground mb-3">Click Refresh to generate recommendations for areas near your office.</p>
              <Button variant="default" size="sm" onClick={fetchRecommendations}>
                <Sparkles className="w-4 h-4 mr-1" /> Generate Recommendations
              </Button>
            </div>
          ) : recsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="ml-2 text-sm text-muted-foreground">Analyzing nearby areas (this may take a moment)...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec, i) => (
                <motion.div key={rec.zipCode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <div className={`rounded-lg border hover:shadow-sm transition-shadow ${
                    rec.isOfficeZip ? 'bg-primary/5 border-primary/20' : ''
                  }`}>
                  <div className="flex items-center gap-4 p-3">
                    <DemandScoreRing score={rec.opportunityScore.total} size={48} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">{rec.zipCode}</span>
                        {rec.isOfficeZip && <Badge variant="secondary" className="text-[10px]">Your Office</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{rec.demandScore.whySentence}</p>
                      <div className="flex gap-3 mt-1">
                        <span className="text-[10px] text-muted-foreground">Demand: {rec.demandScore.total}</span>
                        <span className="text-[10px] text-muted-foreground">Ins. Fit: {Math.round(rec.opportunityScore.insuranceFit)}</span>
                        {rec.marketData?.nppes?.totalMHProviders > 0 && (
                          <span className="text-[10px] text-muted-foreground">MH Providers: {rec.marketData.nppes.totalMHProviders}</span>
                        )}
                      </div>
                    </div>
                    {!rec.isOfficeZip && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        onClick={() => {
                          // Pick the first empty slot, or replace area 2
                          if (!areas?.listingArea1Zip) {
                            updateArea('listingArea1Zip', rec.zipCode);
                          } else if (!areas?.listingArea2Zip) {
                            updateArea('listingArea2Zip', rec.zipCode);
                          } else {
                            toast('Both slots are filled. Change an existing area first.', { icon: <Info className="w-4 h-4" /> });
                          }
                        }}
                      >
                        <ArrowRight className="w-3 h-3 mr-1" /> Use
                      </Button>
                    )}
                  </div>
                  {/* Expandable full demand signals */}
                  {rec.demandScore?.signals?.length > 0 && (
                    <div className="border-t">
                      <button
                        onClick={() => setExpandedRec(expandedRec === rec.zipCode ? null : rec.zipCode)}
                        className="w-full flex items-center justify-center gap-1 py-2 text-xs font-medium text-primary hover:bg-muted/40 transition-colors"
                      >
                        {expandedRec === rec.zipCode ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {expandedRec === rec.zipCode ? 'Hide demand signals' : 'View all demand signals'}
                      </button>
                      {expandedRec === rec.zipCode && (
                        <div className="px-3 pb-3 space-y-2">
                          {rec.demandScore.signals.map((sig, si) => (
                            <DemandSignalCard key={si} signal={sig} />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Location Explorer */}
      <LocationExplorer />

      {/* Educational Note */}
      <Card className="bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
        <CardContent className="pt-4">
          <div className="flex gap-3">
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm space-y-2">
              <p className="font-medium text-blue-800 dark:text-blue-300">How Listing Areas Work</p>
              <ul className="text-blue-700 dark:text-blue-400 space-y-1 list-disc list-inside text-xs">
                <li>Your <strong>office area</strong> is set automatically by PT based on your practice address.</li>
                <li>You can choose up to <strong>2 additional listing areas</strong> to appear in those markets.</li>
                <li>Change <strong>one area at a time</strong> and evaluate for at least 30 days before switching again.</li>
                <li>Telehealth is a <strong>profile attribute</strong>, not a listing area — enable it in your PT profile settings.</li>
                <li>The demand data comes from <strong>CDC, Census Bureau, and HRSA</strong> — all public, verified sources.</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
