'use client';
import { ZipSelect } from '@/components/address-cascade';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  MapPin, Search, Loader2, Star, Trash2, FolderOpen, Save,
  ChevronDown, ChevronUp, Target, TrendingUp, Users, DollarSign,
  AlertCircle, Compass, Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface LaunchScore {
  total: number;
  breakdown: {
    demand: number;
    competition: number;
    serviceFit: number;
    feeFit: number;
  };
}

interface ExplorerResult {
  zipCode: string;
  demandScore: { total: number; signals?: any[] };
  launchScore: LaunchScore;
  marketData?: any;
  score?: number;
  reason?: string;
}

interface SavedExploration {
  id: string;
  name: string;
  homeBaseZip: string;
  maxDistanceMiles: number;
  visitFrequency: string;
  serviceMix: string;
  feeModel: string;
  results: any;
  createdAt: string;
}

function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const radius = (size - 6) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const color = score >= 70 ? 'text-emerald-500' : score >= 45 ? 'text-amber-500' : 'text-red-400';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/30" />
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="currentColor" strokeWidth="3"
          className={color} strokeDasharray={circumference} strokeDashoffset={circumference - progress}
          strokeLinecap="round" />
      </svg>
      <span className={`absolute text-xs font-bold ${color}`}>{score}</span>
    </div>
  );
}

function ResultCard({ result }: { result: ExplorerResult }) {
  const [expanded, setExpanded] = useState(false);
  const ls = result.launchScore;
  const tier = ls.total >= 70 ? 'Hot' : ls.total >= 45 ? 'Warm' : 'Cool';
  const tierColor = tier === 'Hot' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    : tier === 'Warm' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';

  const md = result.marketData || {};
  const census = md.census || {};
  const nppes = md.nppes || {};

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <ScoreRing score={ls.total} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">ZIP {result.zipCode}</span>
                <Badge className={`text-[10px] ${tierColor}`}>{tier}</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Launch Score: {ls.total}/100
                {result.reason && ` — ${result.reason}`}
              </p>
              <div className="flex gap-3 mt-2 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" /> Demand: {ls.breakdown.demand}/40
                </span>
                <span className="flex items-center gap-0.5">
                  <Users className="w-3 h-3" /> Comp: {ls.breakdown.competition}/25
                </span>
                <span className="flex items-center gap-0.5">
                  <Target className="w-3 h-3" /> Svc: {ls.breakdown.serviceFit}/20
                </span>
                <span className="flex items-center gap-0.5">
                  <DollarSign className="w-3 h-3" /> Fee: {ls.breakdown.feeFit}/15
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)}>
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          <AnimatePresence>
            {expanded && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded bg-muted/50">
                    <p className="font-medium text-muted-foreground mb-1">Demographics</p>
                    <p>Population: {census.totalPopulation?.toLocaleString('en-US') || 'N/A'}</p>
                    <p>Median Income: {census.medianIncome ? `$${census.medianIncome.toLocaleString('en-US')}` : 'N/A'}</p>
                    <p>Private Ins.: {census.privateInsuranceRate ? `${census.privateInsuranceRate}%` : 'N/A'}</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50">
                    <p className="font-medium text-muted-foreground mb-1">Competition</p>
                    <p>Psych NPs: {nppes.psychiatricNPs ?? 'N/A'}</p>
                    <p>All Mental Health: {nppes.mentalHealthProviders ?? 'N/A'}</p>
                    {md.hpsa?.isHPSA && <Badge variant="outline" className="text-[9px] mt-1">HPSA Shortage Area</Badge>}
                  </div>
                  {md.cdcPlaces && (
                    <div className="p-2 rounded bg-muted/50 col-span-2">
                      <p className="font-medium text-muted-foreground mb-1">Health Indicators (CDC)</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                        {md.cdcPlaces.depression != null && <p>Depression: {md.cdcPlaces.depression}%</p>}
                        {md.cdcPlaces.mentalHealthNotGood != null && <p>Poor MH Days: {md.cdcPlaces.mentalHealthNotGood}%</p>}
                        {md.cdcPlaces.sleepLess7 != null && <p>Sleep Issues: {md.cdcPlaces.sleepLess7}%</p>}
                        {md.cdcPlaces.binge != null && <p>Binge Drinking: {md.cdcPlaces.binge}%</p>}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function LocationExplorer() {
  const [homeBaseZip, setHomeBaseZip] = useState('');
  const [maxDistance, setMaxDistance] = useState(30);
  const [visitFrequency, setVisitFrequency] = useState('2-3x_week');
  const [serviceMix, setServiceMix] = useState('both');
  const [feeModel, setFeeModel] = useState('insurance');

  // Manual ZIP lookup
  const [manualZips, setManualZips] = useState('');

  // Results
  const [results, setResults] = useState<ExplorerResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedZip, setSearchedZip] = useState('');

  // Save
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);

  // Saved explorations
  const [savedExplorations, setSavedExplorations] = useState<SavedExploration[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Mode
  const [mode, setMode] = useState<'discover' | 'manual'>('discover');

  useEffect(() => {
    loadSaved();
  }, []);

  async function loadSaved() {
    try {
      const res = await fetch('/api/location-explorer');
      if (res.ok) {
        const data = await res.json();
        setSavedExplorations(data.explorations ?? []);
      }
    } catch (e) {
      console.error('Failed to load saved explorations:', e);
    }
  }

  async function handleDiscover() {
    if (!homeBaseZip || homeBaseZip.length !== 5) {
      toast.error('Enter a valid 5-digit ZIP code');
      return;
    }
    setSearching(true);
    setResults([]);
    try {
      const res = await fetch('/api/location-explorer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          homeBaseZip, maxDistanceMiles: maxDistance,
          visitFrequency, serviceMix, feeModel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const sorted = (data.results || []).sort((a: ExplorerResult, b: ExplorerResult) =>
          (b.launchScore?.total ?? b.score ?? 0) - (a.launchScore?.total ?? a.score ?? 0)
        );
        setResults(sorted);
        setSearchedZip(homeBaseZip);
        if (sorted.length === 0) toast.info('No hotspots found in this radius. Try a wider search.');
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'Search failed');
      }
    } catch (e) {
      toast.error('Search failed');
    } finally {
      setSearching(false);
    }
  }

  async function handleManualLookup() {
    const zips = manualZips.split(/[,\s]+/).map(z => z.trim()).filter(z => /^\d{5}$/.test(z));
    if (zips.length === 0) {
      toast.error('Enter at least one valid 5-digit ZIP');
      return;
    }
    if (zips.length > 10) {
      toast.error('Maximum 10 ZIPs at a time');
      return;
    }
    setSearching(true);
    setResults([]);
    try {
      const res = await fetch('/api/location-explorer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          homeBaseZip: homeBaseZip || zips[0],
          zipCodes: zips,
          visitFrequency, serviceMix, feeModel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const sorted = (data.results || []).sort((a: ExplorerResult, b: ExplorerResult) =>
          (b.launchScore?.total ?? 0) - (a.launchScore?.total ?? 0)
        );
        setResults(sorted);
        setSearchedZip(zips.join(', '));
      } else {
        toast.error('Lookup failed');
      }
    } catch (e) {
      toast.error('Lookup failed');
    } finally {
      setSearching(false);
    }
  }

  async function handleSave() {
    if (!saveName.trim()) { toast.error('Enter a name for this exploration'); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/location-explorer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          homeBaseZip: searchedZip.split(',')[0]?.trim() || homeBaseZip,
          maxDistanceMiles: maxDistance,
          visitFrequency, serviceMix, feeModel,
          save: true,
          name: saveName.trim(),
        }),
      });
      if (res.ok) {
        toast.success('Exploration saved!');
        setSaveName('');
        loadSaved();
      }
    } catch (e) {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/location-explorer?id=${id}`, { method: 'DELETE' });
      setSavedExplorations(prev => prev.filter(e => e.id !== id));
      toast.success('Exploration deleted');
    } catch (e) {
      toast.error('Failed to delete');
    }
  }

  function loadExploration(exp: SavedExploration) {
    setHomeBaseZip(exp.homeBaseZip);
    setMaxDistance(exp.maxDistanceMiles);
    setVisitFrequency(exp.visitFrequency);
    setServiceMix(exp.serviceMix);
    setFeeModel(exp.feeModel);
    const expResults = Array.isArray(exp.results) ? exp.results : [];
    setResults(expResults);
    setSearchedZip(exp.homeBaseZip);
    setShowSaved(false);
    toast.success(`Loaded: ${exp.name}`);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Compass className="w-5 h-5 text-primary" /> Location Explorer
        </h3>
        <p className="text-sm text-muted-foreground mt-1">
          Discover high-potential listing areas based on demand, competition, and your practice model.
        </p>
      </div>

      {/* Mode Toggle */}
      <div className="flex gap-2">
        <Button
          variant={mode === 'discover' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setMode('discover')}
        >
          <Zap className="w-3.5 h-3.5 mr-1" /> Discover Hotspots
        </Button>
        <Button
          variant={mode === 'manual' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setMode('manual')}
        >
          <Search className="w-3.5 h-3.5 mr-1" /> Look Up ZIPs
        </Button>
        {savedExplorations.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSaved(!showSaved)}
            className="ml-auto"
          >
            <FolderOpen className="w-3.5 h-3.5 mr-1" /> Saved ({savedExplorations.length})
          </Button>
        )}
      </div>

      {/* Saved Explorations Panel */}
      <AnimatePresence>
        {showSaved && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <Card>
              <CardContent className="p-3 space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Saved Explorations</p>
                {savedExplorations.map(exp => (
                  <div key={exp.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 text-xs">
                    <MapPin className="w-3 h-3 text-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{exp.name}</p>
                      <p className="text-muted-foreground">ZIP {exp.homeBaseZip} · {exp.maxDistanceMiles}mi · {new Date(exp.createdAt).toLocaleDateString('en-US')}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => loadExploration(exp)}>
                      Load
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-destructive" onClick={() => handleDelete(exp.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search Configuration */}
      <Card>
        <CardContent className="p-4 space-y-4">
          {mode === 'discover' ? (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">Your Home Base ZIP</label>
                <ZipSelect value={homeBaseZip} onChange={setHomeBaseZip} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Max Distance: {maxDistance} miles</label>
                <Slider
                  value={[maxDistance]}
                  onValueChange={([v]) => setMaxDistance(v)}
                  min={10}
                  max={50}
                  step={5}
                />
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium">ZIP Codes to Analyze</label>
              <Input
                placeholder="e.g. 10001, 10002, 10003"
                value={manualZips}
                onChange={(e) => setManualZips(e.target.value)}
              />
              <p className="text-[10px] text-muted-foreground">Comma-separated, up to 10 ZIPs</p>
            </div>
          )}

          {/* Practice Preferences */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Visit Frequency</label>
              <Select value={visitFrequency} onValueChange={setVisitFrequency}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="2-3x_week">2-3× / week</SelectItem>
                  <SelectItem value="1x_week">1× / week</SelectItem>
                  <SelectItem value="telehealth_only">Telehealth Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Service Model</label>
              <Select value={serviceMix} onValueChange={setServiceMix}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in_person">In-Person</SelectItem>
                  <SelectItem value="telehealth">Telehealth</SelectItem>
                  <SelectItem value="both">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Fee Model</label>
              <Select value={feeModel} onValueChange={setFeeModel}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="insurance">Insurance</SelectItem>
                  <SelectItem value="private_pay">Private Pay</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={mode === 'discover' ? handleDiscover : handleManualLookup}
            disabled={searching}
            className="w-full"
          >
            {searching ? (
              <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Analyzing Markets...</>
            ) : mode === 'discover' ? (
              <><Compass className="w-4 h-4 mr-1" /> Find Hotspots</>
            ) : (
              <><Search className="w-4 h-4 mr-1" /> Analyze ZIPs</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">
              {results.length} Location{results.length !== 1 ? 's' : ''} Found
              {searchedZip && <span className="font-normal text-muted-foreground"> near {searchedZip}</span>}
            </h4>
          </div>

          <div className="space-y-2">
            {results.map((r, i) => (
              <ResultCard key={`${r.zipCode}-${i}`} result={r} />
            ))}
          </div>

          {/* Save Controls */}
          <Card className="bg-muted/30">
            <CardContent className="p-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Name this exploration..."
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="h-8 text-xs flex-1"
                />
                <Button size="sm" onClick={handleSave} disabled={saving || !saveName.trim()}>
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Save className="w-3.5 h-3.5 mr-1" /> Save</>}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Score Legend */}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-xs text-blue-700 dark:text-blue-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Launch Score Breakdown</p>
              <p className="mt-0.5">Demand (40%) + Competition Gap (25%) + Service Fit (20%) + Fee Model Fit (15%). Scores ≥70 are "Hot", 45-69 are "Warm". All data from CDC, Census, HRSA, and NPPES.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
