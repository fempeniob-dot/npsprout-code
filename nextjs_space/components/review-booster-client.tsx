'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CoachTour } from '@/components/coach-tour';
import { ToolHeader } from '@/components/tool-header';
import { ProofForecast } from '@/components/proof-forecast';
import { GoogleReadinessGate } from '@/components/google-readiness-gate';
import { ToolLauncher, type LauncherPath } from '@/components/tool-launcher';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Star, Copy, CheckCircle2, MessageSquare, Mail, Loader2,
  ExternalLink, Shield, Lightbulb, TrendingUp, AlertTriangle,
  Link2, Sparkles, RefreshCw, Reply, ArrowLeft, ClipboardList,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ReviewShareCard } from '@/components/review-share-card';

type ReviewView = 'launcher' | 'get-reviews' | 'reply' | 'feedback';
const VALID_VIEWS: ReviewView[] = ['get-reviews', 'reply', 'feedback'];
const LAST_PATH_KEY = 'reviews_last_path';

const LAUNCHER_PATHS: LauncherPath[] = [
  {
    id: 'get-reviews',
    icon: Star,
    title: 'Get more Google reviews',
    description: 'Create a warm, HIPAA-safe request you can text or email to a happy patient.',
    est: 'About 30 seconds',
    badge: 'Most used',
  },
  {
    id: 'reply',
    icon: Reply,
    title: 'Reply to a review I received',
    description: 'Paste any review and get a compliant, tone-matched response draft to post back.',
    est: 'About 1 minute',
  },
  {
    id: 'feedback',
    icon: ClipboardList,
    title: 'Collect private feedback first',
    description: 'Share a survey link — every respondent still sees your Google review option.',
    est: 'One-time setup',
  },
];

const VIEW_META: Record<Exclude<ReviewView, 'launcher'>, { title: string; icon: any }> = {
  'get-reviews': { title: 'Get more Google reviews', icon: Star },
  'reply': { title: 'Reply to a review', icon: Reply },
  'feedback': { title: 'Collect private feedback', icon: ClipboardList },
};

export function ReviewBoosterClient() {
  const [view, setView] = useState<ReviewView>('launcher');
  const [hydrated, setHydrated] = useState(false);
  const [isFirstVisit, setIsFirstVisit] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [channel, setChannel] = useState<'sms' | 'email'>('sms');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [hasPlaceId, setHasPlaceId] = useState<boolean | null>(null);
  const [reviewLink, setReviewLink] = useState('');
  const [practiceName, setPracticeName] = useState('');
  const [surveyLink, setSurveyLink] = useState('');
  const [surveyLinkCopied, setSurveyLinkCopied] = useState(false);

  // Decide the entry view once on mount: returning users who have already
  // picked a path jump straight back into that tool; first-timers see the launcher.
  useEffect(() => {
    try {
      const first = !localStorage.getItem('reviews_visited');
      if (first) {
        setIsFirstVisit(true);
        localStorage.setItem('reviews_visited', 'true');
      }
      const last = localStorage.getItem(LAST_PATH_KEY) as ReviewView | null;
      if (last && VALID_VIEWS.includes(last)) {
        setView(last);
      }
    } catch {}
    setHydrated(true);
  }, []);

  const selectPath = (id: string) => {
    const v = id as ReviewView;
    setView(v);
    try { localStorage.setItem(LAST_PATH_KEY, v); } catch {}
  };

  const backToLauncher = () => setView('launcher');

  // Check if Google Place ID is configured + get website slug for survey link
  const checkSetup = useCallback(async () => {
    try {
      const [profileRes, siteRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/website-settings'),
      ]);
      if (profileRes.ok) {
        const data = await profileRes.json();
        const placeId = data?.practiceProfile?.googlePlaceId;
        setHasPlaceId(!!placeId);
        setPracticeName(data?.practiceProfile?.practiceName || '');
        if (placeId) {
          setReviewLink(`https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`);
        }
      }
      if (siteRes.ok) {
        const siteData = await siteRes.json();
        if (siteData?.slug) {
          const base = typeof window !== 'undefined' ? window.location.origin : '';
          setSurveyLink(`${base}/practice/${siteData.slug}#feedback`);
        }
      }
    } catch {
      setHasPlaceId(false);
    }
  }, []);

  useEffect(() => { checkSetup(); }, [checkSetup]);

  const generateRequest = async () => {
    if (!firstName.trim()) {
      toast.error('Enter the patient’s first name');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/reviews/generate-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientFirstName: firstName.trim(), channel }),
      });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
      } else {
        const err = await res.json();
        toast.error(err.error || 'Failed to generate request');
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  // A small "you are here / switch tools" bar shown atop each working surface.
  const renderSurfaceNav = (current: Exclude<ReviewView, 'launcher'>) => (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <button
        onClick={backToLauncher}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-[#23864f]"
      >
        <ArrowLeft className="h-4 w-4" /> All review tools
      </button>
      <div className="flex flex-wrap gap-1.5">
        {VALID_VIEWS.map((v) => {
          const meta = VIEW_META[v as Exclude<ReviewView, 'launcher'>];
          const Icon = meta.icon;
          const active = v === current;
          return (
            <button
              key={v}
              onClick={() => selectPath(v)}
              aria-pressed={active}
              className={
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ' +
                (active
                  ? 'bg-[#23864f] text-white'
                  : 'bg-muted/60 text-muted-foreground hover:text-foreground')
              }
            >
              <Icon className="h-3.5 w-3.5" /> {meta.title}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <CoachTour tourId="reviews-first-request" />
      <CoachTour tourId="reviews-reply" />
      <CoachTour tourId="reviews-feedback" />

      <div data-coach="rv-header">
        <ToolHeader
          title="Reviews"
          description="Generate HIPAA-compliant review requests in 30 seconds."
          icon={Star}
          tourId="reviews"
          guideId={view === 'reply' ? 'reviews-reply' : view === 'feedback' ? 'reviews-feedback' : 'reviews-first-request'}
          feature="reviews"
          learnHref="/learning"
          learnLabel="Learn how reviews boost your visibility"
          eduSlug="review-booster"
        />
      </div>

      {/* Avoid a flash of the wrong view before we read the saved path */}
      {!hydrated ? null : view === 'launcher' ? (
        <>
          {isFirstVisit && <ProofForecast feature="reviews" />}
          <ToolLauncher
            eyebrow="REVIEWS"
            eyebrowIcon={Star}
            title="More 5-star reviews, the compliant way"
            subtitle="Pick what you want to do and we’ll open just that tool — everything else stays tucked away until you need it."
            paths={LAUNCHER_PATHS}
            onSelect={selectPath}
            footer={
              <p className="text-xs text-muted-foreground">
                New here? <strong className="font-medium text-foreground">Get more Google reviews</strong> is the best place to start.
              </p>
            }
          />
        </>
      ) : (
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          {renderSurfaceNav(view)}

          {view === 'get-reviews' && (
            <div className="space-y-6">
              <GoogleReadinessGate context="reviews" />

              {/* Why Reviews Matter */}
              <Card data-coach="rv-why" className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <TrendingUp className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-sm">Why Google reviews matter</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Practices with 10+ reviews get 2× more calls. Each review improves your Google ranking,
                        builds trust before the first visit, and works as free advertising 24/7.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Setup Check */}
              {hasPlaceId === false && (
                <Card className="border-amber-200 bg-amber-50">
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-sm text-amber-800">One-time setup needed</p>
                        <p className="text-xs text-amber-700 mt-0.5 mb-2">
                          To generate a direct review link, add your Google Place ID in Settings.
                          You can find it by searching your practice on Google Maps and copying the ID from the URL.
                        </p>
                        <Link href="/settings">
                          <Button size="sm" variant="outline" className="text-xs h-7 border-amber-300">
                            Go to Settings
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid lg:grid-cols-2 gap-6">
                {/* Generator */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Generate Review Request</CardTitle>
                    <CardDescription>Enter the patient&apos;s first name and we&apos;ll create a warm, compliant message</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1.5" data-coach="rv-first-name">
                      <Label className="text-xs">Patient&apos;s first name</Label>
                      <Input
                        placeholder="e.g., Sarah"
                        value={firstName}
                        onChange={(e: any) => setFirstName(e?.target?.value ?? '')}
                        onKeyDown={(e: any) => e.key === 'Enter' && generateRequest()}
                      />
                      <p className="text-[10px] text-muted-foreground">Only the first name is used — no other patient data is stored or sent.</p>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Send via</Label>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={channel === 'sms' ? 'default' : 'outline'}
                          onClick={() => setChannel('sms')}
                          className="text-xs h-8 flex-1"
                        >
                          <MessageSquare className="w-3 h-3 mr-1.5" /> Text Message
                        </Button>
                        <Button
                          size="sm"
                          variant={channel === 'email' ? 'default' : 'outline'}
                          onClick={() => setChannel('email')}
                          className="text-xs h-8 flex-1"
                        >
                          <Mail className="w-3 h-3 mr-1.5" /> Email
                        </Button>
                      </div>
                    </div>

                    <Button
                      data-coach="rv-generate"
                      onClick={generateRequest}
                      disabled={loading || !firstName.trim() || hasPlaceId === false}
                      className="w-full"
                    >
                      {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Star className="w-4 h-4 mr-2" />}
                      Generate Request
                    </Button>
                  </CardContent>
                </Card>

                {/* Result */}
                <AnimatePresence mode="wait">
                  {result ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                    >
                      <Card className="h-full">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-base">Your Message</CardTitle>
                            <Badge variant="outline" className="text-[10px]">
                              <Shield className="w-2.5 h-2.5 mr-1" /> HIPAA Compliant
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {/* Message Preview */}
                          <div className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-wrap leading-relaxed">
                            {result.message}
                          </div>

                          {/* Compliance Status */}
                          {result.compliance && !result.compliance.compliant && (
                            <div className="bg-red-50 border border-red-200 rounded-lg p-2">
                              <p className="text-xs text-red-700 font-medium">Compliance issues detected:</p>
                              {result.compliance.issues?.map((issue: any, i: number) => (
                                <p key={i} className="text-xs text-red-600 mt-0.5">• {issue.description}</p>
                              ))}
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex gap-2">
                            <Button
                              data-coach="rv-copy"
                              onClick={() => copyToClipboard(result.message)}
                              className="flex-1"
                              variant={copied ? 'outline' : 'default'}
                            >
                              {copied ? (
                                <><CheckCircle2 className="w-4 h-4 mr-1.5" /> Copied!</>
                              ) : (
                                <><Copy className="w-4 h-4 mr-1.5" /> Copy Message</>
                              )}
                            </Button>
                            {reviewLink && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => copyToClipboard(reviewLink)}
                                className="text-xs"
                              >
                                <Link2 className="w-3 h-3 mr-1" /> Copy Review Link
                              </Button>
                            )}
                          </div>

                          {/* Quick Tip */}
                          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2">
                            <p className="text-[10px] text-amber-700 flex items-center gap-1">
                              <Lightbulb className="w-3 h-3" />
                              Best sent 1–2 hours after a positive session. The experience is still fresh.
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ) : (
                    <Card className="h-full flex items-center justify-center">
                      <CardContent className="text-center py-12">
                        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                          <Star className="w-7 h-7 text-primary" />
                        </div>
                        <p className="font-medium text-sm">Your message will appear here</p>
                        <p className="text-xs text-muted-foreground mt-1">Enter a name and generate a request to get started</p>
                      </CardContent>
                    </Card>
                  )}
                </AnimatePresence>
              </div>

              {reviewLink && <ReviewShareCard reviewLink={reviewLink} practiceName={practiceName} />}

              {/* How It Works */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-primary" />
                    How Review Booster Works
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid sm:grid-cols-3 gap-4">
                    {[
                      { step: '1', title: 'Enter first name', desc: 'Just the first name — no last name, no PHI, nothing stored.' },
                      { step: '2', title: 'Copy the message', desc: 'AI generates a warm, compliant message. One click to copy.' },
                      { step: '3', title: 'Send via text or email', desc: 'Paste into your messaging app. Takes 30 seconds total.' },
                    ].map((item) => (
                      <div key={item.step} className="text-center">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                          <span className="text-sm font-bold text-primary">{item.step}</span>
                        </div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {view === 'reply' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  AI Review Response Drafter
                </CardTitle>
                <CardDescription>Paste a patient review and get a HIPAA-compliant response draft in seconds</CardDescription>
              </CardHeader>
              <CardContent>
                <ReviewResponseDrafter />
              </CardContent>
            </Card>
          )}

          {view === 'feedback' && (
            <Card className="border-primary/20" data-coach="rv-feedback-card">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-primary" />
                  Patient Feedback Survey Link
                </CardTitle>
                <CardDescription>
                  Share this link with patients to collect NPS feedback. All respondents see the Google review option — fully FTC &amp; Google compliant.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {surveyLink ? (
                  <>
                    <div className="flex gap-2">
                      <Input value={surveyLink} readOnly className="text-sm bg-muted/50 font-mono" />
                      <Button
                        data-coach="rv-feedback-action"
                        aria-label="Copy survey link"
                        variant={surveyLinkCopied ? 'outline' : 'default'}
                        size="sm"
                        className="shrink-0 min-h-[44px] min-w-[44px]"
                        onClick={() => {
                          navigator.clipboard.writeText(surveyLink);
                          setSurveyLinkCopied(true);
                          toast.success('Survey link copied!');
                          setTimeout(() => setSurveyLinkCopied(false), 2000);
                        }}
                      >
                        {surveyLinkCopied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                      <p className="text-xs text-green-800 font-medium flex items-center gap-1 mb-1">
                        <Shield className="w-3 h-3" /> Compliance Note
                      </p>
                      <p className="text-[11px] text-green-700">
                        This survey link is fully compliant with Google&apos;s review policies and FTC guidelines.
                        Every patient who responds — regardless of their score — sees the same Google review link.
                        No selective routing, no review gating.
                      </p>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-3">
                      <p className="text-xs font-medium mb-1">How to use:</p>
                      <ul className="text-[11px] text-muted-foreground space-y-1">
                        <li>• <strong>After a good session:</strong> Text or email this link to the patient</li>
                        <li>• <strong>In follow-up messages:</strong> Include in appointment follow-up emails</li>
                        <li>• <strong>On printed materials:</strong> Add as a QR code to intake forms or business cards</li>
                      </ul>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-sm text-muted-foreground">Set up your practice website first to generate a survey link.</p>
                    <Link href="/my-website">
                      <Button data-coach="rv-feedback-action" variant="outline" size="sm" className="mt-2 text-xs min-h-[44px]">
                        Set Up Website
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* HIPAA Note */}
          <div className="text-center">
            <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
              <Shield className="w-3 h-3" />
              All messages are HIPAA-compliant. No patient data is stored. Messages never confirm a provider-patient relationship.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/* ─── AI Review Response Drafter ─── */
function ReviewResponseDrafter() {
  const [reviewText, setReviewText] = useState('');
  const [starRating, setStarRating] = useState<number>(5);
  const [platform, setPlatform] = useState('Google');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    if (!reviewText.trim()) {
      toast.error('Paste the review text first');
      return;
    }
    setLoading(true);
    setResponse('');
    try {
      const res = await fetch('/api/review-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewText: reviewText.trim(), starRating, platform }),
      });
      if (res.ok) {
        const data = await res.json();
        setResponse(data.response || '');
      } else {
        toast.error('Failed to generate response');
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const copyResponse = async () => {
    try {
      await navigator.clipboard.writeText(response);
      setCopied(true);
      toast.success('Response copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        {/* Star Rating Selector */}
        <div className="space-y-1.5" data-coach="rr-rating">
          <Label className="text-xs">Review star rating</Label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => setStarRating(n)}
                className="p-0.5"
                type="button"
              >
                <Star className={`w-5 h-5 transition-colors ${n <= starRating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
              </button>
            ))}
          </div>
        </div>
        {/* Platform */}
        <div className="space-y-1.5" data-coach="rr-platform">
          <Label className="text-xs">Platform</Label>
          <div className="flex gap-1.5">
            {['Google', 'Yelp', 'Healthgrades', 'Other'].map(p => (
              <Button
                key={p}
                size="sm"
                variant={platform === p ? 'default' : 'outline'}
                onClick={() => setPlatform(p)}
                className="text-[10px] h-7 px-2"
              >
                {p}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Review Text Input */}
      <div className="space-y-1.5" data-coach="rr-text">
        <Label className="text-xs">Paste the review</Label>
        <Textarea
          placeholder="Paste the patient’s review here..."
          value={reviewText}
          onChange={(e: any) => setReviewText(e?.target?.value ?? '')}
          rows={4}
          className="text-sm"
        />
      </div>

      <Button data-coach="rr-generate" onClick={generate} disabled={loading || !reviewText.trim()} className="w-full min-h-[44px]">
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
        Generate HIPAA-Compliant Response
      </Button>

      {/* Response Output */}
      {response && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="bg-muted/50 rounded-lg p-4 text-sm whitespace-pre-wrap leading-relaxed">
            {response}
          </div>
          <div className="flex gap-2 mt-3">
            <Button data-coach="rr-copy" onClick={copyResponse} variant={copied ? 'outline' : 'default'} className="flex-1 min-h-[44px]">
              {copied ? <><CheckCircle2 className="w-4 h-4 mr-1.5" /> Copied!</> : <><Copy className="w-4 h-4 mr-1.5" /> Copy Response</>}
            </Button>
            <Button onClick={generate} variant="outline" size="sm" className="text-xs">
              <RefreshCw className="w-3 h-3 mr-1" /> Regenerate
            </Button>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 mt-3">
            <p className="text-[10px] text-amber-700 flex items-start gap-1">
              <Shield className="w-3 h-3 mt-0.5 flex-shrink-0" />
              Always review the response before posting. Ensure it doesn&apos;t inadvertently confirm a provider-patient relationship or reference specific treatments.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
