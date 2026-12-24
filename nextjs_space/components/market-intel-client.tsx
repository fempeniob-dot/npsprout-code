'use client';
import { ZipSelect } from '@/components/address-cascade';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CoachTour } from '@/components/coach-tour';
import {
  Search, MapPin, Users, TrendingUp, Building2, Star, DollarSign,
  AlertCircle, Loader2, Plus, Bell, CheckCircle2, ChevronDown, ChevronUp,
  Target, Compass
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { showContactSaveError } from '@/lib/contact-save-error';
import { ToolHeader } from '@/components/tool-header';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { LicensedStatesUnlock } from '@/components/licensed-states-unlock';

interface MarketResult {
  zipCode: string;
  population: number | null;
  medianIncome: number | null;
  providers: Array<{
    name: string;
    address: string;
    rating: number | null;
    reviewCount: number | null;
    placeId: string;
    types: string[];
  }>;
  competitorCount: number;
  opportunityScore: number;
}

interface MarketAlertItem {
  id: string;
  type: string;
  title: string;
  description: string;
  severity: string;
  zipCode: string | null;
  read: boolean;
  createdAt: string;
}

export function MarketIntelClient() {
  const [zipCode, setZipCode] = useState('');
  const [radius, setRadius] = useState('10');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<MarketResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<MarketAlertItem[]>([]);
  const [showAlerts, setShowAlerts] = useState(true);

  // Prefill the ZIP from the practice profile so a known office ZIP is never
  // re-asked. We only prefill an empty field — we never overwrite what the user
  // is actively typing, and searched ZIPs are NOT written back (they often
  // explore other towns).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/profile');
        if (!res.ok) return;
        const data = await res.json();
        const savedZip: string | undefined =
          data?.practiceProfile?.officeZip || data?.practiceProfile?.zipCode || undefined;
        if (active && savedZip) {
          setZipCode((cur) => (cur ? cur : String(savedZip)));
        }
      } catch {
        /* optional convenience only */
      }
    })();
    return () => { active = false; };
  }, []);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/intelligence/alerts');
      if (res.ok) {
        const data = await res.json();
        setAlerts(data.alerts || []);
      }
    } catch {}
  }, []);

  useEffect(() => { loadAlerts(); }, [loadAlerts]);

  const markAlertRead = async (id: string) => {
    try {
      await fetch('/api/intelligence/alerts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertIds: [id] }),
      });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a));
    } catch {}
  };

  const analyzeMarket = async () => {
    if (!zipCode || zipCode?.length < 5) {
      toast.error('Please enter a valid ZIP code');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/market-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zipCode, radius: parseInt(radius) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Analysis failed');
      } else {
        setResults(data);
      }
    } catch {
      setError('Failed to analyze market');
    } finally {
      setLoading(false);
    }
  };

  const addAsContact = async (provider: any) => {
    try {
      const res = await fetch('/api/referral-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: provider?.name ?? 'Unknown',
          address: provider?.address ?? '',
          placeId: provider?.placeId ?? null,
          rating: provider?.rating ?? null,
          reviewCount: provider?.reviewCount ?? null,
          source: 'market_intelligence',
          practiceType: 'therapist',
        }),
      });
      if (res.ok) {
        toast.success('Added to referral contacts!');
      } else {
        const err = await res.json().catch(() => ({}));
        showContactSaveError(res, err, 'Failed to add');
      }
    } catch {
      toast.error('Failed to add contact');
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600';
    if (score >= 40) return 'text-yellow-600';
    return 'text-red-600';
  };

  const [isFirstVisit, setIsFirstVisit] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const visited = localStorage.getItem('market_intel_visited');
      if (!visited) {
        setIsFirstVisit(true);
        localStorage.setItem('market_intel_visited', 'true');
      }
    }
  }, []);

  return (
    <div className="space-y-6">
      <CoachTour tourId="market-intel-search" />
      <div data-coach="mi-header">
        <ToolHeader
          title="Market Intelligence"
          description="Analyze your local market to find referral opportunities and assess competition."
          icon={Search}
          tourId="market-intel"
          guideId="market-intel-search"
          learnHref="/learning"
          learnLabel="Learn how to read your local market"
        />
      </div>

      {isFirstVisit && !results && (
        <FirstTimeExperience
          icon={Compass}
          iconBg="bg-violet-100"
          iconColor="text-violet-600"
          title="Discover Your Market Opportunity"
          whatDescription="Enter your ZIP code to get an instant market analysis — see population demographics, competitor density, and an AI-calculated opportunity score for your area."
          socialProofStat="Low competition areas"
          socialProofLabel="see 2× faster practice growth"
          ctaLabel="Enter Your ZIP Below"
          onCtaClick={() => document.getElementById('zip-input')?.focus()}
          quickSteps={[
            { icon: MapPin, label: 'Area Demographics', description: 'Population & median income data' },
            { icon: Target, label: 'Opportunity Score', description: 'AI-calculated market potential' },
            { icon: Search, label: 'Competitor Intel', description: 'Nearby providers & ratings' },
          ]}
          timeEstimate="Analysis takes about 10 seconds"
        />
      )}


      {/* Market Alerts Section */}
      {alerts.length > 0 && (
        <Card className="border-[#23864f]/20">
          <CardHeader className="pb-2 cursor-pointer" onClick={() => setShowAlerts(!showAlerts)}>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#23864f]" />
                Market Alerts
                {alerts.filter(a => !a.read).length > 0 && (
                  <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                    {alerts.filter(a => !a.read).length} new
                  </Badge>
                )}
              </CardTitle>
              {showAlerts ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </div>
          </CardHeader>
          {showAlerts && (
            <CardContent className="space-y-2 pt-0">
              {alerts.slice(0, 8).map((alert) => (
                <div
                  key={alert.id}
                  className={`flex items-start justify-between gap-3 p-3 rounded-lg border ${
                    alert.read ? 'bg-gray-50 border-gray-100' : 'bg-amber-50/50 border-amber-100'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="outline" className={`text-[10px] ${
                        alert.severity === 'warning' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        'bg-violet-50 text-violet-700 border-violet-200'
                      }`}>
                        {alert.type === 'new_provider' ? 'New Competition' :
                         alert.type === 'provider_closed' ? 'Opportunity' :
                         alert.type === 'density_change' ? 'Density Shift' :
                         'Market Update'}
                      </Badge>
                      <span className="text-[10px] text-gray-400">
                        {new Date(alert.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-gray-800">{alert.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{alert.description}</p>
                  </div>
                  {!alert.read && (
                    <Button size="sm" variant="ghost" className="shrink-0" onClick={() => markAlertRead(alert.id)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      )}

      <LicensedStatesUnlock
        title="Add the states you’re licensed in"
        blurb="We use them across referral discovery, your bio, and ZIP rotation — and to flag cross-state opportunities you can actually serve."
      />

      <Card data-coach="mi-search">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 space-y-1" data-coach="mi-zip">
              <Label>ZIP Code</Label>
              <ZipSelect value={zipCode} onChange={setZipCode} />
            </div>
            <div className="w-32 space-y-1">
              <Label>Radius (mi)</Label>
              <Input
                type="number"
                value={radius}
                onChange={(e: any) => setRadius(e?.target?.value ?? '10')}
                min={1}
                max={50}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={analyzeMarket} disabled={loading} className="w-full md:w-auto min-h-[44px]" data-coach="mi-analyze">
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Search className="w-4 h-4 mr-2" />}
                Analyze
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-4 pb-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </CardContent>
        </Card>
      )}

      {results && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6" data-coach="mi-results">
          {/* Market Overview */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-violet-100 dark:bg-violet-950/30 flex items-center justify-center">
                    <Users className="w-5 h-5 text-violet-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg sm:text-xl font-bold truncate">{results?.population?.toLocaleString() ?? 'N/A'}</p>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Population</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-950/30 flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg sm:text-xl font-bold truncate">${results?.medianIncome?.toLocaleString() ?? 'N/A'}</p>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Median Income</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-950/30 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-orange-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg sm:text-xl font-bold">{results?.competitorCount ?? 0}</p>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Competitors</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-950/30 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className={`text-lg sm:text-xl font-bold ${getScoreColor(results?.opportunityScore ?? 0)}`}>
                      {results?.opportunityScore ?? 0}/100
                    </p>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Opportunity</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Opportunity Score */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Market Opportunity Score</CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={results?.opportunityScore ?? 0} className="h-3" />
              <p className="text-xs text-muted-foreground mt-2">
                {(results?.opportunityScore ?? 0) >= 70
                  ? 'This area has high potential for growth. Low competition with strong demographics.'
                  : (results?.opportunityScore ?? 0) >= 40
                    ? 'Moderate opportunity. Some competition but still room for a new practice.'
                    : 'Competitive market. Consider differentiation strategies.'}
              </p>
            </CardContent>
          </Card>

          {/* Nearby Providers */}
          <Card data-coach="mi-providers">
            <CardHeader>
              <CardTitle className="text-base">Nearby Providers ({(results?.providers ?? [])?.length ?? 0})</CardTitle>
              <CardDescription>Mental health practitioners in this area — potential referral partners</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {(results?.providers ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No providers found in this area. This could be a great opportunity!</p>
                ) : (
                  (results?.providers ?? []).map((provider: any, idx: number) => (
                    <motion.div key={provider?.placeId ?? idx} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.05 }}>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <Building2 className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{provider?.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{provider?.address}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-11 sm:ml-0">
                          {provider?.rating && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Star className="w-3 h-3 text-yellow-500" />
                              {provider.rating} ({provider?.reviewCount ?? 0})
                            </div>
                          )}
                          <Button variant="outline" size="sm" onClick={() => addAsContact(provider)}>
                            <Plus className="w-3 h-3 mr-1" /> Add
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
