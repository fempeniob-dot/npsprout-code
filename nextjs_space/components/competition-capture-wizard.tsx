'use client';
import { AddressCascade } from '@/components/address-cascade';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Target, ArrowRight, ArrowLeft, CheckCircle2, ExternalLink, Users,
  Loader2, Trophy, Info, AlertCircle, Eye, Video, Image as ImageIcon,
  Shield, ThumbsUp, BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface CaptureData {
  zipCode: string;
  state: string;
  unfilteredCount: number | null;
  filteredCount: number;
  insurancePanels: string[];
  specialty: string;
  visitFormat: string;
  videoCount: number | null;
  headshotCount: number | null;
  endorsementCount: number | null;
  acceptingNew: number | null;
}

interface UserProfile {
  insurancePanels?: string[];
  topSpecialties?: string[];
  states?: string[];
  zipCode?: string;
  officeZip?: string;
}

interface CaptureHistoryItem {
  id: string;
  zipCode: string;
  state: string;
  filteredCount: number;
  unfilteredCount: number | null;
  capturedAt: string;
  specialty: string | null;
}

const VISIT_FORMATS = [
  { value: 'in_person', label: 'In-Person' },
  { value: 'telehealth', label: 'Telehealth' },
  { value: 'both', label: 'Both' },
];

export function CompetitionCaptureWizard() {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<UserProfile>({});
  const [capture, setCapture] = useState<CaptureData>({
    zipCode: '', state: '', unfilteredCount: null, filteredCount: 0,
    insurancePanels: [], specialty: '', visitFormat: 'both',
    videoCount: null, headshotCount: null, endorsementCount: null, acceptingNew: null,
  });
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<CaptureHistoryItem[]>([]);
  const [communityData, setCommunityData] = useState<Record<string, { avgFiltered: number; captureCount: number }>>({});
  const [loading, setLoading] = useState(true);
  const [newInsurance, setNewInsurance] = useState('');

  // Load profile + history
  useEffect(() => {
    async function load() {
      try {
        const [areasRes, capturesRes] = await Promise.all([
          fetch('/api/listing-areas'),
          fetch('/api/competition-capture'),
        ]);
        if (areasRes.ok) {
          const data = await areasRes.json();
          setProfile(data);
          setCapture(prev => ({
            ...prev,
            zipCode: data.officeZip ?? data.zipCode ?? '',
            insurancePanels: data.insurancePanels ?? [],
            specialty: data.topSpecialties?.[0] ?? '',
          }));
        }
        if (capturesRes.ok) {
          const data = await capturesRes.json();
          setHistory(data.captures ?? []);
          setCommunityData(data.communityData ?? {});
        }
      } catch (e) {
        console.error('Failed to load:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async () => {
    if (!capture.zipCode || !capture.state || capture.filteredCount === undefined) {
      toast.error('Please fill in the required fields');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/competition-capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(capture),
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Capture saved! +${data.xpEarned} XP earned`);
        setStep(6); // success screen
        // Refresh history
        const histRes = await fetch('/api/competition-capture');
        if (histRes.ok) {
          const histData = await histRes.json();
          setHistory(histData.captures ?? []);
          setCommunityData(histData.communityData ?? {});
        }
      } else {
        const err = await res.json();
        toast.error(err.error ?? 'Failed to save');
      }
    } catch (e) {
      toast.error('Failed to save capture');
    } finally {
      setSaving(false);
    }
  };

  const addInsurance = () => {
    const val = newInsurance.trim();
    if (val && !capture.insurancePanels.includes(val)) {
      setCapture(prev => ({ ...prev, insurancePanels: [...prev.insurancePanels, val] }));
      setNewInsurance('');
    }
  };

  const removeInsurance = (ins: string) => {
    setCapture(prev => ({ ...prev, insurancePanels: prev.insurancePanels.filter(i => i !== ins) }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Show history if user has captures and isn't in wizard
  if (step === 0 && history.length > 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" /> Competition Intel
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              Your competition captures help improve recommendations and build shared intelligence.
            </p>
          </div>
          <Button onClick={() => setStep(1)}>
            <Target className="w-4 h-4 mr-1" /> New Capture
          </Button>
        </div>

        {/* History */}
        <div className="space-y-3">
          {history.slice(0, 10).map((c) => (
            <Card key={c.id} className="border-l-4" style={{ borderLeftColor: c.filteredCount <= 5 ? '#22c55e' : c.filteredCount <= 15 ? '#f59e0b' : '#ef4444' }}>
              <CardContent className="pt-3 pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{c.zipCode}</span>
                      <Badge variant="outline" className="text-[10px]">{c.state}</Badge>
                      {c.specialty && <span className="text-xs text-muted-foreground">{c.specialty}</span>}
                    </div>
                    <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                      <span>Filtered: <strong className="text-foreground">{c.filteredCount}</strong></span>
                      {c.unfilteredCount && <span>Total: {c.unfilteredCount}</span>}
                      {communityData[c.zipCode] && (
                        <span>Community avg: {communityData[c.zipCode].avgFiltered} ({communityData[c.zipCode].captureCount} captures)</span>
                      )}
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(c.capturedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const screens = [
    // Screen 0: Intro / empty state (handled above for history)
    // Screen 1: The "Aha" Setup
    (
      <Card key="screen1">
        <CardContent className="pt-6 pb-6">
          <div className="text-center space-y-4 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold">Your Competition Isn't What You Think</h3>
            <p className="text-muted-foreground">
              Most providers see "400+ therapists" in their area and feel overwhelmed.
              But that's the <strong>wrong number</strong>.
            </p>
            <p className="text-muted-foreground">
              The real question: how many of those 400 match <strong>your exact insurance panels, specialties, and visit format?</strong>
            </p>
            <p className="text-sm font-medium text-primary">Usually? A fraction. Let's find YOUR number.</p>
            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Info className="w-3 h-3" /> Takes about 5 minutes</span>
              <span className="flex items-center gap-1"><Trophy className="w-3 h-3" /> Earns 25 XP</span>
            </div>
            <Button onClick={() => setStep(2)} className="mt-4" size="lg">
              Let's Find Out <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>
    ),
    // Screen 2: Your Filters
    (
      <Card key="screen2">
        <CardHeader>
          <CardTitle className="text-base">Step 1: Your Filters</CardTitle>
          <CardDescription>We've pre-filled from your profile. Edit anything that's not right.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Insurance Panels</Label>
            <div className="flex flex-wrap gap-1.5">
              {capture.insurancePanels.map(ins => (
                <Badge key={ins} variant="secondary" className="cursor-pointer" onClick={() => removeInsurance(ins)}>
                  {ins} <span className="ml-1 text-muted-foreground">&times;</span>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newInsurance}
                onChange={(e: any) => setNewInsurance(e?.target?.value ?? '')}
                placeholder="Add insurance"
                onKeyDown={(e: any) => e.key === 'Enter' && addInsurance()}
                className="flex-1"
              />
              <Button variant="outline" size="sm" onClick={addInsurance}>Add</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Top Specialty</Label>
              <Input
                value={capture.specialty}
                onChange={(e: any) => setCapture(prev => ({ ...prev, specialty: e?.target?.value ?? '' }))}
                placeholder="e.g. Anxiety"
              />
            </div>
            <div className="space-y-2">
              <Label>Visit Format</Label>
              <div className="flex gap-1">
                {VISIT_FORMATS.map(f => (
                  <Button
                    key={f.value}
                    size="sm"
                    variant={capture.visitFormat === f.value ? 'default' : 'outline'}
                    className="text-xs flex-1"
                    onClick={() => setCapture(prev => ({ ...prev, visitFormat: f.value }))}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <AddressCascade fields={["state", "zip"]} value={{ state: capture.state, zip: capture.zipCode }} onChange={p => setCapture(prev => ({ ...prev, state: p.state ?? prev.state, zipCode: p.zip ?? prev.zipCode }))} />
          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
            <Button onClick={() => setStep(3)} disabled={!capture.zipCode || !capture.state}>
              Open PT & Count <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>
    ),
    // Screen 3: Deep Link + Instructions
    (
      <Card key="screen3">
        <CardHeader>
          <CardTitle className="text-base">Step 2: Count on Psychology Today</CardTitle>
          <CardDescription>Open PT, apply your filters, and count the results.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <p className="text-sm font-medium">Instructions:</p>
            <ol className="text-sm text-muted-foreground space-y-2 list-decimal list-inside">
              <li>Click the button below to open Psychology Today's directory</li>
              <li>Enter ZIP code <strong>{capture.zipCode}</strong></li>
              <li>Filter by your insurance panels: <strong>{capture.insurancePanels.join(', ') || 'any'}</strong></li>
              <li>Filter by specialty: <strong>{capture.specialty || 'any'}</strong></li>
              <li>Note the <strong>total count</strong> shown at the top (before filtering)</li>
              <li>Note the <strong>filtered count</strong> after applying your filters</li>
            </ol>
          </div>
          <a
            href={`https://www.psychologytoday.com/us/psychiatrists/${capture.state?.toLowerCase()}/${capture.zipCode}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary hover:underline text-sm"
          >
            <ExternalLink className="w-4 h-4" /> Open Psychology Today Directory
          </a>
          <p className="text-xs text-muted-foreground">
            Tip: Look for "Psychiatrists" category, not "Therapists" — that's your competitive set.
          </p>
          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
            <Button onClick={() => setStep(4)}>I Have My Numbers <ArrowRight className="w-4 h-4 ml-1" /></Button>
          </div>
        </CardContent>
      </Card>
    ),
    // Screen 4: Enter Numbers
    (
      <Card key="screen4">
        <CardHeader>
          <CardTitle className="text-base">Step 3: Enter Your Counts</CardTitle>
          <CardDescription>What did you find?</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Total Providers (unfiltered)</Label>
              <Input
                type="number"
                value={capture.unfilteredCount ?? ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, unfilteredCount: parseInt(e?.target?.value) || null }))}
                placeholder="e.g. 387"
              />
              <p className="text-[10px] text-muted-foreground">The number before applying filters</p>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                Filtered Count <span className="text-red-500">*</span>
              </Label>
              <Input
                type="number"
                value={capture.filteredCount || ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, filteredCount: parseInt(e?.target?.value) || 0 }))}
                placeholder="e.g. 23"
              />
              <p className="text-[10px] text-muted-foreground">After insurance + specialty filters</p>
            </div>
          </div>

          {capture.unfilteredCount && capture.filteredCount > 0 && (
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-3 pb-3">
                <p className="text-sm">
                  <strong className="text-primary">{capture.filteredCount}</strong> out of <strong>{capture.unfilteredCount}</strong> providers match your filters.
                  That's <strong className="text-primary">{Math.round((capture.filteredCount / capture.unfilteredCount) * 100)}%</strong> of the total.
                </p>
                {capture.filteredCount <= 10 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Low filtered competition — this could be a strong market for your practice.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
            <Button onClick={() => setStep(5)} disabled={!capture.filteredCount && capture.filteredCount !== 0}>
              Optional Details <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>
    ),
    // Screen 5: Optional Enrichment
    (
      <Card key="screen5">
        <CardHeader>
          <CardTitle className="text-base">Step 4: Optional Details</CardTitle>
          <CardDescription>Bonus data that improves your competitive intelligence. Skip any you didn't count.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Video className="w-3 h-3" /> Providers with Video</Label>
              <Input
                type="number"
                value={capture.videoCount ?? ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, videoCount: parseInt(e?.target?.value) || null }))}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><ImageIcon className="w-3 h-3" /> Providers with Headshot</Label>
              <Input
                type="number"
                value={capture.headshotCount ?? ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, headshotCount: parseInt(e?.target?.value) || null }))}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><ThumbsUp className="w-3 h-3" /> With Endorsements</Label>
              <Input
                type="number"
                value={capture.endorsementCount ?? ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, endorsementCount: parseInt(e?.target?.value) || null }))}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Eye className="w-3 h-3" /> Accepting New Patients</Label>
              <Input
                type="number"
                value={capture.acceptingNew ?? ''}
                onChange={(e: any) => setCapture(prev => ({ ...prev, acceptingNew: parseInt(e?.target?.value) || null }))}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="flex justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(4)}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Saving...</> : <>Save Capture <CheckCircle2 className="w-4 h-4 ml-1" /></>}
            </Button>
          </div>
        </CardContent>
      </Card>
    ),
    // Screen 6: Success
    (
      <Card key="screen6">
        <CardContent className="pt-6 pb-6">
          <div className="text-center space-y-4 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto">
              <Trophy className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="text-xl font-bold">Capture Saved!</h3>
            <p className="text-muted-foreground">
              +25 XP earned. Your data improves recommendations for you and the community.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" onClick={() => { setStep(0); }}>
                View History
              </Button>
              <Button onClick={() => {
                setCapture(prev => ({ ...prev, unfilteredCount: null, filteredCount: 0, videoCount: null, headshotCount: null, endorsementCount: null, acceptingNew: null }));
                setStep(1);
              }}>
                Capture Another Area
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    ),
  ];

  // For step 0 (no history), show screen 1 directly
  const screenIndex = step === 0 ? 0 : step - 1;

  return (
    <div className="space-y-4">
      {/* Progress indicator */}
      {step >= 1 && step <= 5 && (
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map(s => (
            <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${
              s <= step ? 'bg-primary' : 'bg-muted'
            }`} />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {screens[screenIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
