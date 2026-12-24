'use client';

import { useState, useCallback } from 'react';
import { trackEvent } from '@/lib/track-event';
import { FeatureTour } from '@/components/feature-tour';
import { ToolEducationPanel } from '@/components/tool-education-panel';
import { ProofForecast } from '@/components/proof-forecast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Sparkles, Copy, CheckCircle2, Loader2, RefreshCw, Lightbulb,
  Calendar, Users, Brain, Heart, TrendingUp, Pencil, Hash,
  Clock, Linkedin, Facebook, Instagram, Twitter, Share2,
  ChevronDown, ChevronUp, Zap
} from 'lucide-react';
import { FirstTimeExperience } from '@/components/first-time-experience';

interface GeneratedPost {
  text: string;
  category: string;
  hook: string;
  bestTime: string;
  engagementTip: string;
}

const PLATFORMS = [
  { value: 'linkedin', label: 'LinkedIn', icon: Linkedin, color: 'bg-blue-600', description: 'Professional content, thought leadership', maxChars: 1300 },
  { value: 'facebook', label: 'Facebook', icon: Facebook, color: 'bg-blue-500', description: 'Community engagement, local reach', maxChars: 500 },
  { value: 'instagram', label: 'Instagram', icon: Instagram, color: 'bg-gradient-to-br from-purple-600 to-pink-500', description: 'Visual-first, captions & reels', maxChars: 600 },
  { value: 'x', label: 'X (Twitter)', icon: Twitter, color: 'bg-gray-900', description: 'Quick insights, conversation', maxChars: 280 },
];

const CATEGORIES = [
  { value: 'educational', label: 'Educational Tip', icon: Lightbulb, description: 'Share your expertise', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'myth_busting', label: 'Myth Busting', icon: Brain, description: 'Debunk misconceptions', color: 'bg-red-50 text-red-700 border-red-200' },
  { value: 'behind_the_scenes', label: 'Behind the Scenes', icon: Heart, description: 'Humanize your practice', color: 'bg-pink-50 text-pink-700 border-pink-200' },
  { value: 'seasonal', label: 'Seasonal', icon: Calendar, description: 'Awareness months & seasons', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'patient_journey', label: 'Patient Journey', icon: Users, description: 'What to expect (no PHI)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'community', label: 'Community', icon: Share2, description: 'Local engagement', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'professional_growth', label: 'Professional Growth', icon: TrendingUp, description: 'Your provider journey', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
];

export function SocialContentClient() {
  const [platform, setPlatform] = useState('');
  const [category, setCategory] = useState('');
  const [topic, setTopic] = useState('');
  const [posts, setPosts] = useState<GeneratedPost[]>([]);
  const [generating, setGenerating] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [expandedTips, setExpandedTips] = useState<number | null>(null);

  const generatePosts = useCallback(async () => {
    if (!platform) {
      toast.error('Please select a platform');
      return;
    }
    setGenerating(true);
    setPosts([]);
    try {
      const res = await fetch('/api/social-content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, category: category || 'educational', topic, count: 3 }),
      });
      const data = await res.json();
      if (data.success && data.posts?.length > 0) {
        setPosts(data.posts);
        trackEvent('core_action', 'social_content_generated', { count: data.posts.length });
        toast.success(`${data.posts.length} posts generated!`);
      } else {
        toast.error(data.error || 'No posts generated');
      }
    } catch {
      toast.error('Failed to generate posts');
    } finally {
      setGenerating(false);
    }
  }, [platform, category, topic]);

  const copyPost = (text: string, index: number) => {
    const signature = '\n\n---\nCreated with NP Sprout • npmarketinghub.com';
    navigator.clipboard.writeText(text + signature);
    setCopiedIndex(index);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const updatePostText = (index: number, newText: string) => {
    setPosts(prev => prev.map((p, i) => i === index ? { ...p, text: newText } : p));
  };

  const selectedPlatform = PLATFORMS.find(p => p.value === platform);

  return (
    <div className="space-y-6">
      <FeatureTour tourId="social-content" />

      <ProofForecast feature="social-content" className="mb-4" />
      <ToolEducationPanel slug="social-content-studio" className="mb-4" />
      {/* Header */}
      <Card data-coach="sc-header" className="border-0 shadow-sm" style={{ background: 'linear-gradient(135deg, #23864f 0%, #2f9a62 50%, #ec4899 100%)' }}>
        <CardContent className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Share2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-white font-semibold text-base">Social Content Studio</h3>
              <p className="text-white/75 text-sm mt-0.5">
                Generate HIPAA-safe social media posts tailored to your specialty. Choose a platform, pick a category, and let AI craft content that builds your authority.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Platform Selection */}
      <div data-coach="sc-platform">
        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 block">Choose Platform</Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {PLATFORMS.map((p) => {
            const isSelected = platform === p.value;
            return (
              <button
                key={p.value}
                onClick={() => setPlatform(p.value)}
                className={`p-3 rounded-xl border-2 transition-all text-left ${
                  isSelected ? 'border-primary shadow-md bg-primary/5' : 'border-transparent bg-muted/30 hover:bg-muted/60'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <div className={`w-7 h-7 rounded-lg ${p.color} flex items-center justify-center`}>
                    <p.icon className="w-3.5 h-3.5 text-white" />
                  </div>
                  <span className="font-medium text-sm">{p.label}</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-tight">{p.description}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{p.maxChars} char limit</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Selection */}
      <AnimatePresence>
        {platform && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 block">Content Category</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    onClick={() => setCategory(cat.value)}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      isSelected ? `${cat.color} border-current shadow-sm` : 'border-border hover:border-primary/30'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <cat.icon className="w-3.5 h-3.5" />
                      <span className="text-xs font-medium">{cat.label}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">{cat.description}</p>
                  </button>
                );
              })}
            </div>

            {/* Optional Topic */}
            <div className="mt-4 space-y-2">
              <Label className="text-xs">Specific Topic <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                placeholder="e.g., ADHD in adults, medication management, therapy vs meds..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="text-sm"
              />
            </div>

            {/* Generate Button */}
            <div className="mt-4">
              <Button
                onClick={generatePosts}
                disabled={generating || !platform}
                className="gap-2"
                size="lg"
              >
                {generating ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Generating Posts...</>
                ) : (
                  <><Sparkles className="w-4 h-4" /> Generate 3 Posts</>
                )}
              </Button>
              <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1">
                <Zap className="w-3 h-3" /> All content is HIPAA-safe — no patient information is ever included
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Generated Posts */}
      <AnimatePresence>
        {posts.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Your Generated Posts
                {selectedPlatform && (
                  <Badge variant="outline" className="text-[10px]">{selectedPlatform.label}</Badge>
                )}
              </h4>
              <Button variant="ghost" size="sm" onClick={generatePosts} disabled={generating} className="text-xs gap-1">
                <RefreshCw className="w-3 h-3" /> Regenerate
              </Button>
            </div>

            {posts.map((post, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="overflow-hidden hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    {/* Post Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {post.hook}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setEditingIndex(editingIndex === index ? null : index)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => copyPost(post.text, index)}
                        >
                          {copiedIndex === index ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Post Content */}
                    {editingIndex === index ? (
                      <Textarea
                        value={post.text}
                        onChange={(e) => updatePostText(index, e.target.value)}
                        className="min-h-[120px] text-sm mb-2"
                      />
                    ) : (
                      <div className="bg-muted/30 rounded-lg p-3 mb-3">
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{post.text}</p>
                      </div>
                    )}

                    {/* Character count */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-mono ${
                          selectedPlatform && post.text.length > selectedPlatform.maxChars
                            ? 'text-red-600'
                            : 'text-muted-foreground'
                        }`}>
                          {post.text.length}{selectedPlatform ? `/${selectedPlatform.maxChars}` : ''} chars
                        </span>
                      </div>
                      <button
                        onClick={() => setExpandedTips(expandedTips === index ? null : index)}
                        className="text-[10px] text-primary flex items-center gap-0.5 hover:underline"
                      >
                        <Lightbulb className="w-3 h-3" /> Posting tips
                        {expandedTips === index ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>

                    {/* Tips */}
                    <AnimatePresence>
                      {expandedTips === index && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                              <p className="text-[10px] text-blue-600 dark:text-blue-400 flex items-center gap-1 font-medium"><Clock className="w-3 h-3" /> Best Time</p>
                              <p className="text-xs text-blue-800 dark:text-blue-300 mt-0.5">{post.bestTime}</p>
                            </div>
                            <div className="p-2 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900">
                              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium"><TrendingUp className="w-3 h-3" /> Engagement Tip</p>
                              <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">{post.engagementTip}</p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </Card>
              </motion.div>
            ))}

            {/* HIPAA Reminder */}
            <Card className="border-dashed bg-amber-50/50 dark:bg-amber-950/10 border-amber-200 dark:border-amber-900">
              <CardContent className="p-3">
                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                  <strong>Before posting:</strong> Review all content to ensure it contains no patient-identifying information, specific case details, or medical advice that could be interpreted as a diagnosis. When in doubt, keep it general and educational.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty State */}
      {posts.length === 0 && !generating && (
        <FirstTimeExperience
          icon={Share2}
          title="Your Social Content Studio"
          whatDescription="AI creates HIPAA-safe, engagement-optimized posts for your practice across LinkedIn, Facebook, Instagram, and Twitter — each tailored to the platform's best practices."
          communityCounter="2,400+"
          communityCounterLabel="social posts generated by PMHNPs"
          socialProofStat="Practices posting 3x/week see 2.5x more inbound inquiries"
          quickSteps={[
            { icon: Sparkles, label: 'AI-Written Posts', description: 'Platform-specific content with hooks and hashtags' },
            { icon: Clock, label: 'Best Time to Post', description: 'Optimal posting windows for healthcare audiences' },
            { icon: Heart, label: 'Engagement Tips', description: 'Actionable advice to boost reach on each post' },
          ]}
          ctaLabel="Select a platform above and click Generate"
          timeEstimate="Generate your first post in under 60 seconds"
        />
      )}
    </div>
  );
}
