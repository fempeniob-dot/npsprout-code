'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import {
  MapPin, RefreshCw, Copy, CheckCircle2, AlertCircle, TrendingUp,
  Lightbulb, Clock, Star, Zap, ArrowRight, Users, Target,
  Sparkles, Loader2, Wand2, FileText, ExternalLink, MoreHorizontal
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ToolHeader } from '@/components/tool-header';
import { ProofForecast } from '@/components/proof-forecast';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { ZipRotationV2 } from './zip-rotation-v2';
import { CompetitionCaptureWizard } from './competition-capture-wizard';
import { InquiryPulse } from './inquiry-pulse';
import { VideoPhotoStudio } from './video-photo-studio';
import { EndorsementRequest } from './endorsement-request';
import { SpecialtyAdvisor } from './specialty-advisor';
import { OneClickOptimize } from './one-click-optimize';
import { ProfileGapCard } from './profile-gap-card';
import { LicensedStatesUnlock } from '@/components/licensed-states-unlock';
import { SavedInsuranceAnswer } from '@/components/insurance-choices';

interface ZipSuggestion {
  zip: string;
  city: string;
  population: number;
  competitorEstimate: string;
  reason: string;
  opportunityScore: number;
}

const HEADLINE_TEMPLATES = [
  'Compassionate psychiatric care that meets you where you are.',
  'Specialized PMHNP services for anxiety, depression, and beyond.',
  'Medication management & therapy referral coordination\u2014all in one place.',
  'Your mental health journey starts with the right partnership.',
  'Board-certified psychiatric care, accepting new patients.',
  'Telehealth & in-person psychiatric services for the whole family.',
  'Struggling with ADHD, anxiety, or depression? I can help.',
  'Evidence-based psychiatric care with a personal touch.',
  'Helping you find balance\u2014expert medication management & support.',
  'Open availability. Accepting most major insurances.',
];

const PROFILE_TIPS = [
  {
    title: 'Choose your 2 listing areas strategically',
    desc: 'PT gives you 1 automatic + 2 choosable listing areas. Pick areas based on demand data and competition, not just proximity.',
    category: 'visibility',
  },
  {
    title: 'Add a 30-second video introduction',
    desc: 'Profiles with video get significantly more engagement. Use your phone\u2014professional lighting helps but isn\u2019t required.',
    category: 'engagement',
  },
  {
    title: 'Review your listing areas every 30\u201390 days',
    desc: 'Change one area at a time and give it at least 30 days to evaluate before making another change. Track inquiry patterns.',
    category: 'visibility',
  },
  {
    title: 'List all accepted insurances explicitly',
    desc: 'Patients filter by insurance. Missing even one plan means missing those patients entirely.',
    category: 'conversion',
  },
  {
    title: 'Use specific condition keywords',
    desc: 'Instead of "anxiety," try "generalized anxiety disorder" or "social anxiety." Patients search for specific conditions.',
    category: 'seo',
  },
  {
    title: 'Mention populations you serve',
    desc: 'Add "adults," "adolescents," "veterans," or "LGBTQ+" to attract patients looking for specialized care.',
    category: 'conversion',
  },
  {
    title: 'Include your availability clearly',
    desc: '"Currently accepting new patients" or "Same-week appointments available" increases inquiry rates.',
    category: 'conversion',
  },
  {
    title: 'Add a professional headshot',
    desc: 'Profiles with photos get 2\u20133x more clicks. A friendly, professional headshot builds trust before first contact.',
    category: 'engagement',
  },
];

export function PsychTodayClient() {
  // Support ?tab= query param for deep-linking from nudges
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab && ['profile-builder', 'zip-rotation', 'profile-refresh', 'headlines', 'competition', 'inquiry-pulse', 'video-photo'].includes(tab)) {
        return tab;
      }
    }
    return 'profile-builder';
  });
  const [currentZips, setCurrentZips] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [suggestions, setSuggestions] = useState<ZipSuggestion[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null);
  const [refreshChecklist, setRefreshChecklist] = useState<Record<string, boolean>>({});
  // AI PT Optimizer
  const [aiHeadlines, setAiHeadlines] = useState<any[]>([]);
  const [aiBioSections, setAiBioSections] = useState<any>(null);
  const [aiAudit, setAiAudit] = useState<any>(null);
  const [aiOptLoading, setAiOptLoading] = useState<string | null>(null);
  // Profile Builder wizard state
  const [builderStep, setBuilderStep] = useState(0);
  const [builderData, setBuilderData] = useState({
    specialties: '', populations: '', approach: '', tone: 'warm',
  });
  const [builderResult, setBuilderResult] = useState<any>(null);
  const [builderLoading, setBuilderLoading] = useState(false);
  const [editedSections, setEditedSections] = useState<Record<string, string>>({});
  const [builderCopied, setBuilderCopied] = useState<string | null>(null);

  // PT Freshness state
  const [freshnessData, setFreshnessData] = useState<{
    lastRefreshAt: string | null;
    daysSinceRefresh: number | null;
    status: 'fresh' | 'aging' | 'stale' | 'unknown';
    seasonal: { theme: string; angle: string } | null;
    ptProfileUrl: string | null;
  } | null>(null);
  const [seasonalRefresh, setSeasonalRefresh] = useState<any>(null);
  const [generatingRefresh, setGeneratingRefresh] = useState(false);
  const [refreshCopied, setRefreshCopied] = useState<string | null>(null);
  const [markingRefreshed, setMarkingRefreshed] = useState(false);

  const refreshItems = [
    { id: 'headline', label: 'Updated headline or tagline' },
    { id: 'bio', label: 'Refreshed bio text (even small changes help)' },
    { id: 'zips', label: 'Rotated ZIP codes to new areas' },
    { id: 'insurance', label: 'Verified insurance list is current' },
    { id: 'photo', label: 'Photo is recent and professional' },
    { id: 'availability', label: 'Availability status is accurate' },
  ];

  const completedRefreshCount = Object.values(refreshChecklist).filter(Boolean).length;
  const refreshProgress = Math.round((completedRefreshCount / refreshItems.length) * 100);

  // Load freshness data on mount
  useEffect(() => {
    fetch('/api/pt-freshness')
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data) setFreshnessData(data); })
      .catch(() => {});
  }, []);

  const generateSeasonalRefresh = async () => {
    setGeneratingRefresh(true);
    try {
      const res = await fetch('/api/pt-freshness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_seasonal_refresh' }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setSeasonalRefresh(data.refresh);
      toast.success('Seasonal bio refresh generated!');
    } catch {
      toast.error('Failed to generate seasonal refresh.');
    } finally {
      setGeneratingRefresh(false);
    }
  };

  const markProfileRefreshed = async () => {
    setMarkingRefreshed(true);
    try {
      const res = await fetch('/api/pt-freshness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_refreshed' }),
      });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setFreshnessData(prev => prev ? {
        ...prev,
        lastRefreshAt: data.lastRefreshAt,
        daysSinceRefresh: 0,
        status: 'fresh',
      } : null);
      setLastRefreshed(new Date().toLocaleDateString());
      toast.success('Profile marked as refreshed! Your freshness indicator is now green.');
    } catch {
      toast.error('Failed to update refresh status.');
    } finally {
      setMarkingRefreshed(false);
    }
  };

  const copyRefreshSection = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setRefreshCopied(key);
      toast.success('Copied! Paste it into your Psychology Today profile.');
      setTimeout(() => setRefreshCopied(null), 3000);
    } catch {
      toast.error('Failed to copy.');
    }
  };

  const builderSteps = [
    { title: 'Specialties', desc: 'What conditions do you treat?' },
    { title: 'Populations', desc: 'Who do you serve?' },
    { title: 'Approach', desc: 'Describe your treatment approach' },
    { title: 'Details', desc: 'Insurance & tone preferences' },
  ];

  const PT_LIMITS = [
    { key: 'whatIHelp', label: 'What can I help with?', limit: 640 },
    { key: 'myApproach', label: "What's my approach?", limit: 360 },
    { key: 'aboutMe', label: 'About me', limit: 360 },
  ];

  const generateProfile = async () => {
    setBuilderLoading(true);
    try {
      const insuranceResponse = await fetch('/api/practice-assets', { cache: 'no-store' });
      if (!insuranceResponse.ok) throw new Error('Could not load the saved insurance answer');
      const savedInsurance = await insuranceResponse.json();
      const res = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'psychology_today',
          contentType: 'full_profile',
          context: {
            specialties: builderData.specialties,
            populations: builderData.populations,
            approach: builderData.approach,
            insurances: savedInsurance.insurances || 'Not specified. Do not claim accepted insurance or payment arrangements.',
            tone: builderData.tone,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        let result = data?.content || data;
        // If result is a string (LLM returned unparsed JSON), try to parse it
        if (typeof result === 'string') {
          try {
            const cleaned = result.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
            result = JSON.parse(cleaned);
          } catch { /* keep as string */ }
        }
        setBuilderResult(result);
        // Initialize editable sections — handle both { text, charCount } and flat string values
        const initial: Record<string, string> = {};
        PT_LIMITS.forEach(sec => {
          const val = result?.[sec.key];
          if (typeof val === 'object' && val !== null && 'text' in val) {
            initial[sec.key] = val.text || '';
          } else if (typeof val === 'string') {
            initial[sec.key] = val;
          } else {
            initial[sec.key] = '';
          }
        });
        setEditedSections(initial);
        toast.success('Profile generated! Review and copy each section.');
      } else {
        toast.error('Generation failed. Try again.');
      }
    } catch {
      toast.error('Failed to generate profile');
    } finally {
      setBuilderLoading(false);
    }
  };

  const copyBuilderSection = (key: string) => {
    const text = editedSections[key] || '';
    navigator.clipboard.writeText(text);
    setBuilderCopied(key);
    toast.success('Copied to clipboard!');
    setTimeout(() => setBuilderCopied(null), 2000);
  };

  const analyzeZips = async () => {
    if (!currentZips.trim()) {
      toast.error('Enter at least one ZIP code');
      return;
    }
    setAnalyzing(true);
    try {
      const zips = currentZips.split(',').map(z => z.trim()).filter(Boolean);
      // Use market intelligence endpoint for real data where available
      const results: ZipSuggestion[] = [];
      for (const zip of zips.slice(0, 3)) {
        try {
          const res = await fetch('/api/market-intelligence', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ zipCode: zip, radius: 10 }),
          });
          if (res.ok) {
            const data = await res.json();
            results.push({
              zip,
              city: data?.city || 'Your area',
              population: data?.population || 0,
              competitorEstimate: data?.competitors ? `${data.competitors} nearby` : 'Low',
              reason: data?.opportunityScore > 70
                ? 'High population, fewer competitors\u2014strong opportunity'
                : data?.opportunityScore > 40
                ? 'Moderate density, some competitors\u2014worth testing'
                : 'Higher competition\u2014consider adjacent ZIPs',
              opportunityScore: data?.opportunityScore || 50,
            });
          }
        } catch {
          // Skip failed ZIP lookups
        }
      }
      if (results.length === 0) {
        // Provide general guidance if API calls failed
        results.push({
          zip: currentZips.split(',')[0]?.trim() || '00000',
          city: 'Your area',
          population: 0,
          competitorEstimate: 'Unknown',
          reason: 'Enter your ZIP to see competition data. Try ZIPs in adjacent suburbs for less competition.',
          opportunityScore: 50,
        });
      }
      setSuggestions(results);
      toast.success(`Analyzed ${results.length} ZIP code(s)`);
    } catch {
      toast.error('Analysis failed. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const copyHeadline = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const markRefreshed = () => {
    markProfileRefreshed();
  };

  const { data: session } = useSession() || {};
  const userGoal = (session?.user as any)?.preferredGoal || '';
  const [isFirstVisit, setIsFirstVisit] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const visited = localStorage.getItem('psych_today_visited');
      if (!visited) {
        setIsFirstVisit(true);
        localStorage.setItem('psych_today_visited', 'true');
      }
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* Compact standardized header — the tool starts immediately below it.
          The full "how it works" walkthrough lives in the side-sheet, so it
          no longer eats the top of the page. */}
      <ToolHeader
        title="Psychology Today"
        description="Maximize your Psychology Today visibility with ZIP rotation, profile refresh tools, and headline generators."
        icon={Star}
        tourId="psych-today"
        learnHref="/learning"
        learnLabel="Learn how to optimize your PT profile"
        eduSlug="pt-optimizer"
      />

      {/* First-run only: the "why this matters" proof strip motivates on the
          very first visit, then disappears so returning users get straight
          to the tool. */}
      {isFirstVisit && userGoal !== 'visibility' && <ProofForecast feature="psych-today" />}

      {/* Bridge banner for visibility goal users */}
      {isFirstVisit && userGoal === 'visibility' && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 border-amber-200 dark:border-amber-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">You chose visibility as your goal — great choice!</p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 leading-relaxed">
                    Psychology Today is the #1 place patients search for providers. Tap <strong>Optimize my profile</strong> below to rewrite your whole listing in one pass, then use <strong>ZIP Rotation</strong> to appear in more searches.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* One-click full profile optimizer (easy button) — the single primary hero.
          The guided, section-by-section builder is always available as a calm
          secondary path via onEditManually. */}
      {/* Dynamic "here's what we know about you" + progressive gap-fill. Reads the
          real profile, confirms captured fields, and asks only for what's missing. */}
      <div data-coach="pt-profile">
        <ProfileGapCard className="mb-4" />
      </div>

      <div data-coach="pt-optimize">
        <OneClickOptimize
          onEditManually={() => {
            setActiveTab('profile-builder');
            if (typeof window !== 'undefined') {
              setTimeout(() => document.getElementById('guided-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
            }
          }}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList data-coach="pt-tabs" className="w-full md:w-auto flex-wrap h-auto gap-0.5 p-1">
          <TabsTrigger value="profile-builder" className="text-xs sm:text-sm">
            <Wand2 className="w-3.5 h-3.5 mr-1" /> Guided Builder
          </TabsTrigger>
          <TabsTrigger value="zip-rotation" className="text-xs sm:text-sm">ZIP Rotation</TabsTrigger>
          <TabsTrigger value="profile-refresh" className="text-xs sm:text-sm">Profile Refresh</TabsTrigger>
          <TabsTrigger value="headlines" className="text-xs sm:text-sm">Headlines</TabsTrigger>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-xs sm:text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${['competition', 'inquiry-pulse', 'video-photo'].includes(activeTab) ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <MoreHorizontal className="w-3.5 h-3.5 mr-1" /> More
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setActiveTab('competition')}>Competition Intel</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActiveTab('inquiry-pulse')}>Inquiry Pulse</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setActiveTab('video-photo')}>Video &amp; Photo</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TabsList>

        {/* Profile Builder Tab — the calm, guided secondary path for people who
            prefer to answer questions and shape each section themselves. */}
        <TabsContent value="profile-builder" className="space-y-4 mt-4">
          <Card id="guided-builder" className="scroll-mt-24 bg-gradient-to-r from-primary/5 to-purple-500/5 border-primary/20">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center gap-2 mb-1">
                <Wand2 className="w-5 h-5 text-primary" />
                <h3 className="font-semibold">Guided builder — shape each section yourself</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Prefer to answer a few questions and control each section? Answer 4 quick prompts and we’ll draft all 3
                Psychology Today bio sections within their character limits (640 / 360 / 360). This is the hands-on
                alternative to the one-tap optimizer above — use whichever you like.
              </p>
            </CardContent>
          </Card>

          {/* Step Progress */}
          {!builderResult && (
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center gap-2 mb-4">
                  {builderSteps.map((step, i) => (
                    <div key={i} className="flex items-center gap-1 flex-1">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        i <= builderStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}>
                        {i < builderStep ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                      </div>
                      <span className="text-[10px] text-muted-foreground hidden sm:inline">{step.title}</span>
                      {i < builderSteps.length - 1 && <div className={`flex-1 h-0.5 mx-1 ${i < builderStep ? 'bg-primary' : 'bg-muted'}`} />}
                    </div>
                  ))}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={builderStep} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm font-medium">{builderSteps[builderStep]?.title}</p>
                        <p className="text-xs text-muted-foreground">{builderSteps[builderStep]?.desc}</p>
                      </div>

                      {builderStep === 0 && (
                        <div className="space-y-2">
                          <Label>Conditions you treat (comma-separated)</Label>
                          <Input
                            placeholder="Anxiety, Depression, ADHD, PTSD, Bipolar Disorder, OCD"
                            value={builderData.specialties}
                            onChange={(e: any) => setBuilderData(d => ({ ...d, specialties: e.target.value }))}
                          />
                          <p className="text-[10px] text-muted-foreground">Tip: Be specific — “generalized anxiety disorder” performs better than just “anxiety” in PT search.</p>
                        </div>
                      )}

                      {builderStep === 1 && (
                        <div className="space-y-2">
                          <Label>Populations you serve</Label>
                          <Input
                            placeholder="Adults, Adolescents, Veterans, LGBTQ+, Seniors"
                            value={builderData.populations}
                            onChange={(e: any) => setBuilderData(d => ({ ...d, populations: e.target.value }))}
                          />
                          <p className="text-[10px] text-muted-foreground">Patients filter by population. Listing yours helps the right people find you.</p>
                        </div>
                      )}

                      {builderStep === 2 && (
                        <div className="space-y-2">
                          <Label>Your treatment approach (brief description)</Label>
                          <Input
                            placeholder="Medication management combined with collaborative care, evidence-based..."
                            value={builderData.approach}
                            onChange={(e: any) => setBuilderData(d => ({ ...d, approach: e.target.value }))}
                          />
                          <p className="text-[10px] text-muted-foreground">What makes your approach unique? Patients want to know what to expect.</p>
                        </div>
                      )}

                      {builderStep === 3 && (
                        <div className="space-y-3">
                          <div className="space-y-2">
                            <Label>Saved insurance & payment options</Label>
                            <SavedInsuranceAnswer />
                          </div>
                          <div className="space-y-2">
                            <Label>Preferred tone</Label>
                            <div className="flex gap-2">
                              {['warm', 'professional', 'clinical', 'conversational'].map(t => (
                                <Button
                                  key={t}
                                  size="sm"
                                  variant={builderData.tone === t ? 'default' : 'outline'}
                                  onClick={() => setBuilderData(d => ({ ...d, tone: t }))}
                                  className="text-xs capitalize flex-1"
                                >
                                  {t}
                                </Button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setBuilderStep(Math.max(0, builderStep - 1))}
                        disabled={builderStep === 0}
                      >
                        Back
                      </Button>
                      {builderStep < 3 ? (
                        <Button
                          size="sm"
                          onClick={() => setBuilderStep(builderStep + 1)}
                        >
                          Next <ArrowRight className="w-3 h-3 ml-1" />
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={generateProfile}
                          disabled={builderLoading}
                        >
                          {builderLoading ? (
                            <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Generating...</>
                          ) : (
                            <><Sparkles className="w-4 h-4 mr-1" /> Generate Full Profile</>
                          )}
                        </Button>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </CardContent>
            </Card>
          )}

          {/* Builder Results */}
          {builderResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600" /> Your Profile is Ready
                </h3>
                <Button size="sm" variant="outline" className="text-xs" onClick={() => { setBuilderResult(null); setEditedSections({}); setBuilderStep(0); }}>
                  <RefreshCw className="w-3 h-3 mr-1" /> Start Over
                </Button>
              </div>

              {PT_LIMITS.map((sec) => {
                const text = editedSections[sec.key] || '';
                const charCount = text.length;
                const isOver = charCount > sec.limit;
                const pct = Math.min(100, Math.round((charCount / sec.limit) * 100));
                return (
                  <Card key={sec.key} className={isOver ? 'border-red-300 dark:border-red-900' : ''}>
                    <CardContent className="pt-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm font-medium">{sec.label}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${isOver ? 'bg-red-500' : pct > 90 ? 'bg-amber-400' : 'bg-green-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                            </div>
                            <span className={`text-xs ${isOver ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
                              {charCount} / {sec.limit}
                            </span>
                            {isOver && <AlertCircle className="w-3 h-3 text-red-500" />}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-7"
                          onClick={() => copyBuilderSection(sec.key)}
                        >
                          {builderCopied === sec.key ? <CheckCircle2 className="w-3 h-3 text-green-600 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                          {builderCopied === sec.key ? 'Copied!' : 'Copy'}
                        </Button>
                      </div>
                      <textarea
                        value={text}
                        onChange={(e: any) => setEditedSections(prev => ({ ...prev, [sec.key]: e.target.value }))}
                        className="w-full min-h-[100px] p-3 text-xs bg-muted/50 border rounded-lg resize-y focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </CardContent>
                  </Card>
                );
              })}

              <Card className="bg-violet-50 dark:bg-violet-950/20 border-violet-200 dark:border-violet-900">
                <CardContent className="pt-4">
                  <div className="flex gap-3">
                    <Lightbulb className="w-5 h-5 text-violet-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-violet-800 dark:text-violet-300 mb-1">How to Update Your PT Profile</p>
                      <ol className="text-xs text-violet-700 dark:text-violet-400 space-y-1 list-decimal list-inside">
                        <li>Log in to <strong>psychologytoday.com/pro</strong></li>
                        <li>Go to <strong>My Profile → Edit Profile</strong></li>
                        <li>Copy each section above and paste into the matching PT box</li>
                        <li>Click <strong>Save & Publish</strong></li>
                      </ol>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* ZIP Rotation Tab - V2 */}
        <TabsContent value="zip-rotation" className="space-y-4 mt-4">
          <LicensedStatesUnlock
            title="Licensed in more than one state?"
            blurb="Add every state you can practice in so ZIP rotation can reach patients across each market you serve — not just your home ZIP."
          />
          <ZipRotationV2 />
        </TabsContent>

        {/* Profile Refresh Tab */}
        <TabsContent value="profile-refresh" className="space-y-4 mt-4">
          {/* Freshness Indicator Card */}
          {freshnessData && (
            <Card className={`border-2 ${
              freshnessData.status === 'fresh' ? 'border-emerald-200 bg-emerald-50/50' :
              freshnessData.status === 'aging' ? 'border-amber-200 bg-amber-50/50' :
              freshnessData.status === 'stale' ? 'border-red-200 bg-red-50/50' :
              'border-gray-200 bg-gray-50/50'
            }`}>
              <CardContent className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      freshnessData.status === 'fresh' ? 'bg-emerald-100' :
                      freshnessData.status === 'aging' ? 'bg-amber-100' :
                      freshnessData.status === 'stale' ? 'bg-red-100' :
                      'bg-gray-100'
                    }`}>
                      <RefreshCw className={`w-6 h-6 ${
                        freshnessData.status === 'fresh' ? 'text-emerald-600' :
                        freshnessData.status === 'aging' ? 'text-amber-600' :
                        freshnessData.status === 'stale' ? 'text-red-600' :
                        'text-gray-400'
                      }`} />
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900">Profile Freshness</h4>
                      <p className="text-sm text-gray-600">
                        {freshnessData.status === 'fresh' && `Updated ${freshnessData.daysSinceRefresh} days ago — looking great!`}
                        {freshnessData.status === 'aging' && `${freshnessData.daysSinceRefresh} days since last refresh — time to update`}
                        {freshnessData.status === 'stale' && `${freshnessData.daysSinceRefresh} days old — refresh urgently for better ranking`}
                        {freshnessData.status === 'unknown' && 'No refresh recorded yet — set your baseline today'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={markProfileRefreshed}
                      disabled={markingRefreshed}
                    >
                      {markingRefreshed ? (
                        <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      )}
                      I Updated My Profile
                    </Button>
                    {freshnessData.ptProfileUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(freshnessData.ptProfileUrl!, '_blank')}
                      >
                        <ExternalLink className="h-3.5 w-3.5 mr-1" />
                        Edit on PT
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Seasonal AI Refresh Generator */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#23864f]" /> Seasonal Bio Refresh
                  </CardTitle>
                  <CardDescription>
                    {freshnessData?.seasonal ? (
                      <>AI-generated bio update with a <strong>{freshnessData.seasonal.theme}</strong> seasonal angle</>
                    ) : (
                      'Get a fresh, seasonally-relevant version of your bio sections'
                    )}
                  </CardDescription>
                </div>
                <Button
                  onClick={generateSeasonalRefresh}
                  disabled={generatingRefresh}
                  className="bg-[#23864f] hover:bg-[#23864f]/90 text-white"
                >
                  {generatingRefresh ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</>
                  ) : (
                    <><Wand2 className="h-4 w-4 mr-2" />Generate Refresh</>
                  )}
                </Button>
              </div>
            </CardHeader>
            {seasonalRefresh && (
              <CardContent className="space-y-4">
                {seasonalRefresh.seasonalNote && (
                  <div className="bg-violet-50 border border-violet-100 rounded-lg p-3">
                    <p className="text-sm text-violet-700 flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 shrink-0" />
                      {seasonalRefresh.seasonalNote}
                    </p>
                  </div>
                )}
                {[{ key: 'whatIHelp', label: 'What can I help with?', limit: 640 },
                  { key: 'myApproach', label: "What's my approach?", limit: 360 },
                  { key: 'aboutMe', label: 'About me', limit: 360 }].map(({ key, label, limit }) => {
                  const section = seasonalRefresh[key];
                  if (!section) return null;
                  const charCount = section.charCount || section.text?.length || 0;
                  return (
                    <div key={key} className="rounded-lg border border-gray-200 p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h5 className="text-sm font-medium text-gray-700">{label}</h5>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-mono ${charCount > limit ? 'text-red-500' : 'text-emerald-600'}`}>
                            {charCount}/{limit}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => copyRefreshSection(key, section.text)}
                          >
                            {refreshCopied === key ? (
                              <><CheckCircle2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />Copied</>
                            ) : (
                              <><Copy className="h-3.5 w-3.5 mr-1" />Copy</>
                            )}
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{section.text}</p>
                    </div>
                  );
                })}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => window.open('https://member.psychologytoday.com/us/profile', '_blank')}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open Psychology Today Editor
                </Button>
              </CardContent>
            )}
          </Card>

          {/* Original Refresh Checklist */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-primary" /> Refresh Checklist
              </CardTitle>
              <CardDescription>
                Walk through this checklist each time you update your profile.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Refresh Progress</p>
                  <p className="text-xs text-muted-foreground">{completedRefreshCount} of {refreshItems.length} items completed</p>
                </div>
                {lastRefreshed && (
                  <Badge variant="outline" className="text-xs">
                    <Clock className="w-3 h-3 mr-1" /> Last: {lastRefreshed}
                  </Badge>
                )}
              </div>
              <Progress value={refreshProgress} className="h-2" />

              <div className="space-y-2">
                {refreshItems.map((item) => (
                  <label key={item.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-accent cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={refreshChecklist[item.id] || false}
                      onChange={(e) => setRefreshChecklist({ ...refreshChecklist, [item.id]: e.target.checked })}
                      className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                    />
                    <span className={`text-sm ${refreshChecklist[item.id] ? 'line-through text-muted-foreground' : ''}`}>
                      {item.label}
                    </span>
                    {refreshChecklist[item.id] && <CheckCircle2 className="w-4 h-4 text-green-600 ml-auto" />}
                  </label>
                ))}
              </div>

              {refreshProgress === 100 && (
                <Button onClick={markProfileRefreshed} disabled={markingRefreshed} className="w-full">
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Mark Profile as Refreshed
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI-Powered Headlines Tab */}
        <TabsContent value="headlines" className="space-y-4 mt-4">
          {/* AI Headline Generator */}
          <Card className="bg-gradient-to-r from-purple-50 to-violet-50 dark:from-purple-950/20 dark:to-violet-950/20 border-purple-200 dark:border-purple-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-600" />
                  <div>
                    <p className="text-sm font-medium text-purple-800 dark:text-purple-300">AI Profile Optimizer</p>
                    <p className="text-xs text-purple-600 dark:text-purple-400">Generate headlines and bio sections personalized to your specialties, following PT\'s character limits.</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      setAiOptLoading('headlines');
                      try {
                        const res = await fetch('/api/ai-automate', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'pt_optimize', type: 'headlines' }),
                        });
                        if (res.ok) { const d = await res.json(); setAiHeadlines(d?.result?.headlines || []); toast.success('Personalized headlines generated!'); }
                      } catch { toast.error('Generation failed'); }
                      finally { setAiOptLoading(null); }
                    }}
                    disabled={aiOptLoading === 'headlines'}
                  >
                    {aiOptLoading === 'headlines' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 mr-1" />}
                    Headlines
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      setAiOptLoading('bio_sections');
                      try {
                        const res = await fetch('/api/ai-automate', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'pt_optimize', type: 'bio_sections' }),
                        });
                        if (res.ok) { const d = await res.json(); setAiBioSections(d?.result || null); toast.success('Bio sections generated within character limits!'); }
                      } catch { toast.error('Generation failed'); }
                      finally { setAiOptLoading(null); }
                    }}
                    disabled={aiOptLoading === 'bio_sections'}
                  >
                    {aiOptLoading === 'bio_sections' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <FileText className="w-3.5 h-3.5 mr-1" />}
                    Bio Sections
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      setAiOptLoading('full_audit');
                      try {
                        const res = await fetch('/api/ai-automate', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'pt_optimize', type: 'full_audit' }),
                        });
                        if (res.ok) { const d = await res.json(); setAiAudit(d?.result || null); toast.success('Profile audit complete!'); }
                      } catch { toast.error('Audit failed'); }
                      finally { setAiOptLoading(null); }
                    }}
                    disabled={aiOptLoading === 'full_audit'}
                  >
                    {aiOptLoading === 'full_audit' ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Target className="w-3.5 h-3.5 mr-1" />}
                    Full Audit
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI Generated Headlines */}
          {aiHeadlines.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-600" /> AI-Generated Headlines
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {aiHeadlines.map((h: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg border hover:border-purple-300 transition-colors">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium flex-1 mr-3">{h.text}</p>
                        <Button variant="ghost" size="sm" onClick={() => copyHeadline(h.text, 100 + i)} className="flex-shrink-0">
                          {copiedIdx === 100 + i ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                        </Button>
                      </div>
                      {h.why && <p className="text-xs text-muted-foreground mt-1">\u2192 {h.why}</p>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Bio Sections */}
          {aiBioSections && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-purple-600" /> AI-Generated Bio Sections
                </CardTitle>
                <CardDescription>Optimized for Psychology Today\u2019s character limits. Copy each section directly.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[{ key: 'whatIHelp', label: 'What can I help with?', limit: 640 },
                  { key: 'myApproach', label: 'What\u2019s my approach?', limit: 360 },
                  { key: 'aboutMe', label: 'About me', limit: 360 }].map(sec => {
                  const data = aiBioSections[sec.key];
                  if (!data) return null;
                  return (
                    <div key={sec.key} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-sm font-medium">{sec.label}</p>
                          <p className="text-xs text-muted-foreground">{data.charCount || data.text?.length || 0}/{sec.limit} characters</p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(data.text); toast.success('Copied!'); }}>
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-xs bg-muted/50 p-3 rounded whitespace-pre-wrap">{data.text}</p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* AI Audit Results */}
          {aiAudit && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="w-5 h-5 text-purple-600" /> Profile Audit
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center p-4">
                  <div className="text-4xl font-bold" style={{ color: (aiAudit.score || 0) > 70 ? '#22c55e' : (aiAudit.score || 0) > 40 ? '#f59e0b' : '#ef4444' }}>
                    {aiAudit.score || 0}/100
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Profile Optimization Score</p>
                </div>
                {aiAudit.strengths?.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2 text-green-700">✓ Strengths</p>
                    {aiAudit.strengths.map((s: string, i: number) => (
                      <p key={i} className="text-xs text-muted-foreground ml-4 mb-1">• {s}</p>
                    ))}
                  </div>
                )}
                {aiAudit.improvements?.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2 text-amber-700">\u2191 Improvements</p>
                    {aiAudit.improvements.map((imp: any, i: number) => (
                      <div key={i} className="ml-4 mb-2 p-2 rounded bg-amber-50 dark:bg-amber-950/20">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px] capitalize">{imp.priority}</Badge>
                          <p className="text-xs font-medium">{imp.area}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{imp.suggestion}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ===== ENDORSEMENT REQUEST ===== */}
          <EndorsementRequest />

          {/* ===== STAR 3 SPECIALTY ADVISOR ===== */}
          <SpecialtyAdvisor />

          {/* Static Headlines (fallback) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" /> Quick Headlines
              </CardTitle>
              <CardDescription>Pre-written headlines you can use right away.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {HEADLINE_TEMPLATES.map((h, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border hover:border-primary/30 transition-colors">
                    <p className="text-sm flex-1 mr-3">{h}</p>
                    <Button variant="ghost" size="sm" onClick={() => copyHeadline(h, i)} className="flex-shrink-0">
                      {copiedIdx === i ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Competition Intel Tab */}
        <TabsContent value="competition" className="space-y-4 mt-4">
          <CompetitionCaptureWizard />
        </TabsContent>

        {/* Inquiry Pulse Tab */}
        <TabsContent value="inquiry-pulse" className="space-y-4 mt-4">
          <InquiryPulse />
        </TabsContent>

        {/* Tips Tab */}
        <TabsContent value="video-photo" className="space-y-4 mt-4">
          <VideoPhotoStudio />
        </TabsContent>
      </Tabs>
    </div>
  );
}