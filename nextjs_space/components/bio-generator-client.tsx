'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { trackEvent } from '@/lib/track-event';
import { useSession } from 'next-auth/react';
import { ToolHeader } from '@/components/tool-header';
import { ProofForecast } from '@/components/proof-forecast';
import { ProfileGapCard, BIO_GAP_COPY } from '@/components/profile-gap-card';
import { FirstTimeExperience } from '@/components/first-time-experience';
import {
  Sparkles, Copy, Check, Loader2, FileText, Target, Lightbulb,
  RefreshCw, Tag, PenTool, Search
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

interface BioResult {
  bio: string;
  headline: string;
  keywords: string[];
  tips: string[];
}

export function BioGeneratorClient() {
  const [platform, setPlatform] = useState('psychology_today');
  const [tone, setTone] = useState('professional');
  const [focus, setFocus] = useState('general');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<BioResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [fromOnboarding, setFromOnboarding] = useState(false);

  // Pick up the bio drafted during onboarding so the user can refine it here.
  useEffect(() => {
    try {
      const draft = localStorage.getItem('onboarding_bio_draft');
      if (draft && draft.trim()) {
        setResult({ bio: draft, headline: '', keywords: [], tips: [] });
        setFromOnboarding(true);
        localStorage.removeItem('onboarding_bio_draft');
        toast.success("Here's the bio we drafted during onboarding — refine it below or regenerate.");
      }
    } catch {}
  }, []);

  const generateBio = async () => {
    setLoading(true);
    setProgress(0);
    setResult(null);
    try {
      const response = await fetch('/api/bio-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, tone, focus }),
      });

      if (!response.ok) {
        const errData = await response.json();
        toast.error(errData?.error ?? 'Generation failed');
        setLoading(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        toast.error('Failed to start stream');
        setLoading(false);
        return;
      }

      const decoder = new TextDecoder();
      let partialRead = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        partialRead += decoder.decode(value, { stream: true });
        const lines = partialRead.split('\n');
        partialRead = lines.pop() ?? '';
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed?.status === 'processing') {
                setProgress((prev: number) => Math.min((prev ?? 0) + 3, 95));
              } else if (parsed?.status === 'completed') {
                setResult(parsed?.result ?? null);
                setProgress(100);
                trackEvent('core_action', 'bio_generated', { platform });
                setLoading(false);
                return;
              } else if (parsed?.status === 'error') {
                toast.error(parsed?.message ?? 'Generation failed');
                setLoading(false);
                return;
              }
            } catch {
              // skip
            }
          }
        }
      }
      setLoading(false);
    } catch (err) {
      console.error('Bio generation error:', err);
      toast.error('Failed to generate bio');
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, addSignature = false) => {
    try {
      const content = addSignature ? `${text ?? ''}\n\nCreated with NP Sprout — free marketing tools for PMHNPs • npmarketinghub.com` : (text ?? '');
      await navigator.clipboard.writeText(content);
      setCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const { data: session } = useSession() || {};
  const userGoal = (session?.user as any)?.preferredGoal || '';
  const [isFirstVisit, setIsFirstVisit] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const visited = localStorage.getItem('bio_generator_visited');
      if (!visited) {
        setIsFirstVisit(true);
        localStorage.setItem('bio_generator_visited', 'true');
      }
    }
  }, []);

  return (
    <div className="space-y-6">
      <div data-coach="bg-header">
        <ToolHeader
          title="Write My Bio"
          description="Generate compelling professional bios optimized for different platforms."
          icon={Sparkles}
          tourId="bio-generator"
          learnHref="/learning"
          learnLabel="Learn how a strong bio boosts your visibility"
          eduSlug="bio-generator"
        />
      </div>
      {isFirstVisit && !fromOnboarding && <ProofForecast feature="bio-generator" className="mb-4" />}

      {/* Shared "here's what we know about you" + paste-to-enrich card. Same
          profile data drives the bio, so confirming/filling gaps here sharpens
          every generation. Slim banner variant keeps the tool (and any
          onboarding draft) front and center per the declutter doctrine. */}
      <div data-coach="bg-profile">
        <ProfileGapCard copy={BIO_GAP_COPY} variant="banner" />
      </div>

      {/* Bridge banner for brand goal users */}
      {isFirstVisit && !fromOnboarding && userGoal === 'brand' && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="bg-gradient-to-r from-purple-50 to-fuchsia-50 dark:from-purple-950/20 dark:to-fuchsia-950/20 border-purple-200 dark:border-purple-900">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-purple-800 dark:text-purple-300">Building your brand starts here!</p>
                  <p className="text-xs text-purple-700 dark:text-purple-400 mt-0.5 leading-relaxed">
                    A compelling bio is the foundation of your professional brand. Choose your platform and tone below, and AI will generate a polished bio in seconds. Use it on Psychology Today, LinkedIn, your website — everywhere.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* FirstTimeExperience for users with no previous bio */}
      {isFirstVisit && !result && !fromOnboarding && (
        <FirstTimeExperience
          icon={PenTool}
          iconBg="bg-purple-100"
          iconColor="text-purple-600"
          title="Generate Your Professional Bio"
          whatDescription="Create platform-optimized bios in seconds. Choose your tone, select a platform, and AI writes a compelling bio using your practice details."
          socialProofStat="Avg. 3 bios generated"
          socialProofLabel="per user on first visit"
          ctaLabel="Configure & Generate Below"
          onCtaClick={() => document.getElementById('bio-config')?.scrollIntoView({ behavior: 'smooth' })}
          quickSteps={[
            { icon: Target, label: 'Choose Platform', description: 'Psychology Today, LinkedIn, website, or general' },
            { icon: Sparkles, label: 'Select Tone', description: 'Warm, clinical, or professional voice' },
            { icon: Search, label: 'Get SEO Keywords', description: 'Every bio includes optimization tips' },
          ]}
          timeEstimate="Takes about 30 seconds to generate"
        />
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" data-coach="bg-config">
        {/* Config Panel */}
        <Card className={`lg:col-span-1 lg:order-none ${fromOnboarding ? 'order-2' : ''}`}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" /> Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label>Platform</Label>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="psychology_today">Psychology Today</SelectItem>
                  <SelectItem value="google_business">Google Business</SelectItem>
                  <SelectItem value="website">Practice Website</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Tone</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="warm">Warm & Approachable</SelectItem>
                  <SelectItem value="clinical">Clinical</SelectItem>
                  <SelectItem value="casual">Conversational</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Focus Area</Label>
              <Select value={focus} onValueChange={setFocus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General Practice</SelectItem>
                  <SelectItem value="anxiety">Anxiety & Depression</SelectItem>
                  <SelectItem value="adhd">ADHD</SelectItem>
                  <SelectItem value="trauma">Trauma & PTSD</SelectItem>
                  <SelectItem value="pediatric">Child & Adolescent</SelectItem>
                  <SelectItem value="geriatric">Geriatric</SelectItem>
                  <SelectItem value="addiction">Substance Use</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={generateBio} disabled={loading} className="w-full">
              {loading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating...</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" /> Generate Bio</>
              )}
            </Button>
            {loading && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Processing...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-1.5">
                  <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <div className={`lg:col-span-2 space-y-4 lg:order-none ${fromOnboarding ? 'order-1' : ''}`}>
          {result ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              {fromOnboarding && (
                <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
                  <Sparkles className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-primary/90 leading-relaxed">
                    <span className="font-semibold">This is your first draft from onboarding.</span> Copy it as-is, tweak the wording, or adjust the platform &amp; tone on the left and regenerate.
                  </p>
                </div>
              )}
              {/* Headline */}
              {result?.headline && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Target className="w-4 h-4 text-primary" /> Headline
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{result.headline}</p>
                      <Button variant="ghost" size="icon" onClick={() => copyToClipboard(result?.headline ?? '')}>
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Bio */}
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" /> Generated Bio
                    </CardTitle>
                    <Button variant="outline" size="sm" onClick={() => copyToClipboard(result?.bio ?? '', true)}>
                      <Copy className="w-3 h-3 mr-1" /> Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{result?.bio ?? ''}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Keywords */}
              {(result?.keywords ?? []).length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Tag className="w-4 h-4 text-primary" /> Suggested Keywords
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {(result?.keywords ?? []).map((kw: string, i: number) => (
                        <Badge key={i} variant="secondary">{kw}</Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Tips */}
              {(result?.tips ?? []).length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-yellow-500" /> Optimization Tips
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {(result?.tips ?? []).map((tip: string, i: number) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <span className="text-primary mt-0.5">•</span>
                          <span className="text-muted-foreground">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <Button variant="outline" onClick={generateBio} className="w-full">
                <RefreshCw className="w-4 h-4 mr-2" /> Generate Another Version
              </Button>
            </motion.div>
          ) : !loading ? (
            <Card>
              <CardContent className="pt-12 pb-12 text-center">
                <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-1">Ready to Create Your Bio</h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Configure your preferences on the left and click Generate to create an AI-powered professional bio optimized for your chosen platform.
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
