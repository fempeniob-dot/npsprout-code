'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  MapPin, Loader2, CheckCircle2, Copy, Sparkles, Star, Camera,
  MessageSquareText, Tag, ListChecks, ChevronRight, RefreshCw, Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface QaItem { question: string; answer: string; }
interface Draft { text: string; cta: string; angle: string; charCount: number; month: string; }
interface Setup {
  primaryCategory: string | null;
  attributes: string[];
  qaItems: QaItem[] | null;
  photoReminderDone: boolean;
  setupCompleted: boolean;
}
interface State {
  enabled: boolean;
  setup: Setup;
  lastPostGeneratedAt: string | null;
  currentDraft: Draft | null;
  currentDraftApproved: boolean;
  reviewRequestsQueued: number;
}

const REVIEW_TEMPLATES = [
  'Hi! It was a pleasure supporting you. If you felt comfortable with your care, a quick Google review would mean a lot and helps others find support. Thank you!',
  'Thank you for trusting me with your care. If you have a moment, a short Google review would help other people in our community find help when they need it.',
  'I appreciate you! A brief Google review about your experience would help others take that first step toward care. No pressure at all — thank you either way.',
];

export function GbpEasy() {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [approving, setApproving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  // wizard
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [suggesting, setSuggesting] = useState(false);
  const [category, setCategory] = useState('');
  const [suggestedCats, setSuggestedCats] = useState<string[]>([]);
  const [attributes, setAttributes] = useState<string[]>([]);
  const [suggestedAttrs, setSuggestedAttrs] = useState<string[]>([]);
  const [qaItems, setQaItems] = useState<QaItem[]>([]);
  const [savingSetup, setSavingSetup] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/gbp-autopilot');
      const data = await res.json();
      if (res.ok) {
        setState(data);
        if (data.setup?.primaryCategory) setCategory(data.setup.primaryCategory);
        if (data.setup?.attributes) setAttributes(data.setup.attributes);
        if (data.setup?.qaItems) setQaItems(data.setup.qaItems);
      }
    } catch { /* noop */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (enabled: boolean) => {
    setToggling(true);
    try {
      const res = await fetch('/api/gbp-autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle', enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed');
      await load();
      if (enabled) toast.success('Autopilot on — your first post is ready to review!');
      else toast('Autopilot paused.');
    } catch (e: any) {
      toast.error(e?.message || 'Could not update. Please try again.');
    } finally { setToggling(false); }
  };

  const approve = async () => {
    setApproving(true);
    try {
      const res = await fetch('/api/gbp-autopilot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve_post' }),
      });
      if (!res.ok) throw new Error();
      setState((s) => s ? { ...s, currentDraftApproved: true } : s);
      toast.success('Post approved! Copy it into your Google Business Profile.');
    } catch { toast.error('Could not approve. Please try again.'); }
    finally { setApproving(false); }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const res = await fetch('/api/gbp-autopilot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_post' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error);
      setState((s) => s ? { ...s, currentDraft: data.currentDraft, currentDraftApproved: false } : s);
      toast.success('New post drafted!');
    } catch { toast.error('Could not regenerate. Please try again.'); }
    finally { setRegenerating(false); }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    toast.success('Copied to clipboard!');
  };

  // wizard actions
  const openWizard = () => { setWizardOpen(true); setWizardStep(0); };

  const runSuggest = async () => {
    setSuggesting(true);
    try {
      const res = await fetch('/api/gbp-autopilot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_qa' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error);
      if (!category) setCategory(data.primaryCategory || '');
      setSuggestedCats(data.suggestedCategories || []);
      setSuggestedAttrs(data.attributes || []);
      if (attributes.length === 0) setAttributes(data.attributes || []);
      if (qaItems.length === 0) setQaItems(data.qaItems || []);
      toast.success('Suggestions ready — edit anything you like.');
    } catch (e: any) { toast.error(e?.message || 'Could not generate suggestions.'); }
    finally { setSuggesting(false); }
  };

  const toggleAttr = (attr: string) => {
    setAttributes((prev) => prev.includes(attr) ? prev.filter((a) => a !== attr) : [...prev, attr]);
  };

  const saveSetup = async (photoDone: boolean) => {
    setSavingSetup(true);
    try {
      const res = await fetch('/api/gbp-autopilot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup', primaryCategory: category, attributes, qaItems, photoReminderDone: photoDone }),
      });
      if (!res.ok) throw new Error();
      await load();
      toast.success('Google Profile setup saved!');
      setWizardOpen(false);
    } catch { toast.error('Could not save. Please try again.'); }
    finally { setSavingSetup(false); }
  };

  if (loading) {
    return (
      <Card><CardContent className="p-6 flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></CardContent></Card>
    );
  }

  const enabled = state?.enabled;
  const draft = state?.currentDraft;
  const setupCompleted = state?.setup?.setupCompleted;

  return (
    <Card id="easy-start" className="scroll-mt-24 border-2" style={{ borderColor: enabled ? '#23864f' : undefined }}>
      <CardContent className="p-4 sm:p-6">
        {/* Header toggle row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: enabled ? '#23864f' : '#e5edf3' }}>
              <MapPin className={`w-6 h-6 ${enabled ? 'text-white' : 'text-[#23864f]'}`} />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Keep my Google profile active</h3>
              <p className="text-sm text-muted-foreground mt-0.5 max-w-md">
                Google favors profiles that post regularly and collect reviews. Turn this on and we'll draft a fresh post every month plus ready-to-send review requests.
              </p>
            </div>
          </div>
          <Switch checked={!!enabled} disabled={toggling} onCheckedChange={toggle} className="mt-1" />
        </div>

        <AnimatePresence>
          {enabled && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-5 space-y-4">

                {/* This month's post */}
                <div className="rounded-xl border p-4 bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      <MessageSquareText className="w-4 h-4" style={{ color: '#23864f' }} />
                      This month's post{draft?.month ? ` · ${draft.month}` : ''}
                    </div>
                    {state?.currentDraftApproved && (
                      <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="w-3 h-3 mr-1" />Approved</Badge>
                    )}
                  </div>
                  {draft ? (
                    <>
                      <p className="text-sm bg-background rounded-lg p-3 border">{draft.text}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <Badge variant="outline">{draft.cta}</Badge>
                        <span>{draft.charCount} characters</span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2 mt-3">
                        {!state?.currentDraftApproved && (
                          <Button size="sm" onClick={approve} disabled={approving} style={{ backgroundColor: '#23864f' }} className="flex-1">
                            {approving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
                            Approve
                          </Button>
                        )}
                        <Button size="sm" variant="outline" onClick={() => copyText(draft.text)} className="flex-1">
                          <Copy className="w-4 h-4 mr-1.5" /> Copy
                        </Button>
                        <Button size="sm" variant="ghost" onClick={regenerate} disabled={regenerating} className="flex-1">
                          {regenerating ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-1.5" />}
                          New draft
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Your post is being prepared…</p>
                  )}
                </div>

                {/* Review requests */}
                <div className="rounded-xl border p-4">
                  <div className="flex items-center gap-1.5 text-sm font-semibold mb-1">
                    <Star className="w-4 h-4 text-amber-500" />
                    3 review requests ready to send
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">More 5-star reviews = higher local ranking. Send these to happy patients after a visit.</p>
                  <div className="space-y-2">
                    {REVIEW_TEMPLATES.map((t, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg border p-2.5 bg-muted/20">
                        <p className="text-xs flex-1">{t}</p>
                        <Button size="sm" variant="ghost" className="h-7 px-2 flex-shrink-0" onClick={() => copyText(t)}>
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Setup wizard entry */}
                <div className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      <ListChecks className="w-4 h-4" style={{ color: '#23864f' }} />
                      Profile optimization
                      {setupCompleted && <Badge className="bg-green-100 text-green-700 ml-1">Done</Badge>}
                    </div>
                    <Button size="sm" variant={setupCompleted ? 'outline' : 'default'} onClick={openWizard} style={!setupCompleted ? { backgroundColor: '#23864f' } : undefined}>
                      {setupCompleted ? 'Review setup' : 'Set up'} <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Pick your best category, add attributes, pre-write patient Q&As, and add photos — all the things Google rewards.
                  </p>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Setup Wizard */}
        <AnimatePresence>
          {wizardOpen && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setWizardOpen(false)}>
              <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
                className="bg-background w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}>
                <div className="p-5">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-bold text-lg">Optimize your Google Profile</h4>
                    <span className="text-xs text-muted-foreground">Step {wizardStep + 1} of 4</span>
                  </div>
                  <div className="flex gap-1 mb-4">
                    {[0, 1, 2, 3].map((s) => (
                      <div key={s} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: s <= wizardStep ? '#23864f' : '#e5e7eb' }} />
                    ))}
                  </div>

                  {wizardStep === 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold"><Tag className="w-4 h-4" style={{ color: '#23864f' }} /> Primary category</div>
                      <p className="text-xs text-muted-foreground">This is the single biggest ranking factor. Pick the most accurate one.</p>
                      <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Mental health service" />
                      {suggestedCats.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedCats.map((c) => (
                            <button key={c} onClick={() => setCategory(c)} className="text-xs px-2 py-1 rounded-md border hover:bg-muted">{c}</button>
                          ))}
                        </div>
                      )}
                      {!category && suggestedCats.length === 0 && (
                        <Button size="sm" variant="outline" onClick={runSuggest} disabled={suggesting}>
                          {suggesting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                          Suggest for me
                        </Button>
                      )}
                    </div>
                  )}

                  {wizardStep === 1 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold"><ListChecks className="w-4 h-4" style={{ color: '#23864f' }} /> Attributes</div>
                      <p className="text-xs text-muted-foreground">Tap the ones that describe your practice.</p>
                      {suggestedAttrs.length === 0 && (
                        <Button size="sm" variant="outline" onClick={runSuggest} disabled={suggesting}>
                          {suggesting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                          Suggest attributes
                        </Button>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {Array.from(new Set([...suggestedAttrs, ...attributes])).map((a) => {
                          const on = attributes.includes(a);
                          return (
                            <button key={a} onClick={() => toggleAttr(a)}
                              className={`text-xs px-2.5 py-1.5 rounded-full border transition-colors ${on ? 'text-white' : 'hover:bg-muted'}`}
                              style={on ? { backgroundColor: '#23864f', borderColor: '#23864f' } : undefined}>
                              {on && <Check className="w-3 h-3 inline mr-1" />}{a}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {wizardStep === 2 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold"><MessageSquareText className="w-4 h-4" style={{ color: '#23864f' }} /> Pre-written Q&amp;As</div>
                      <p className="text-xs text-muted-foreground">These answer common patient questions right on your profile.</p>
                      {qaItems.length === 0 && (
                        <Button size="sm" variant="outline" onClick={runSuggest} disabled={suggesting}>
                          {suggesting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                          Write them for me
                        </Button>
                      )}
                      {qaItems.map((qa, i) => (
                        <div key={i} className="space-y-1.5 rounded-lg border p-3">
                          <Input value={qa.question} onChange={(e) => setQaItems((p) => p.map((x, j) => j === i ? { ...x, question: e.target.value } : x))} className="text-sm font-medium" placeholder="Question" />
                          <Textarea value={qa.answer} onChange={(e) => setQaItems((p) => p.map((x, j) => j === i ? { ...x, answer: e.target.value } : x))} rows={2} className="text-sm" placeholder="Answer" />
                          <button onClick={() => copyText(`Q: ${qa.question}\nA: ${qa.answer}`)} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {wizardStep === 3 && (
                    <div className="space-y-3 text-center py-2">
                      <div className="w-14 h-14 rounded-full bg-[#e5edf3] flex items-center justify-center mx-auto"><Camera className="w-7 h-7" style={{ color: '#23864f' }} /></div>
                      <div className="text-sm font-semibold">Add a few photos</div>
                      <p className="text-xs text-muted-foreground max-w-xs mx-auto">Profiles with photos get more clicks and calls. Add your headshot, your office, and your logo directly in Google Business Profile. It only takes a minute.</p>
                    </div>
                  )}

                  {/* Wizard footer */}
                  <div className="flex gap-2 mt-5">
                    {wizardStep > 0 && (
                      <Button variant="outline" onClick={() => setWizardStep((s) => s - 1)} className="flex-1">Back</Button>
                    )}
                    {wizardStep < 3 ? (
                      <Button onClick={() => setWizardStep((s) => s + 1)} className="flex-1" style={{ backgroundColor: '#23864f' }}>Next</Button>
                    ) : (
                      <Button onClick={() => saveSetup(true)} disabled={savingSetup} className="flex-1" style={{ backgroundColor: '#23864f' }}>
                        {savingSetup ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                        Finish setup
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
