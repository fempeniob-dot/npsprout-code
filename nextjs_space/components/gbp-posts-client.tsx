'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Copy, CheckCircle2, ExternalLink, Sparkles, Loader2, RefreshCw,
  Calendar, Lightbulb, Users as UsersIcon, TrendingUp, Clock, FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { FirstTimeExperience } from '@/components/first-time-experience';
import { Globe, Search as SearchIcon, Eye } from 'lucide-react';

interface GbpPost {
  id: string;
  text: string;
  cta: string;
  category: string;
  angle: string;
  charCount: number;
  copied?: boolean;
  createdAt: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: typeof Lightbulb; color: string; description: string }> = {
  educational_tip: {
    label: 'Educational Tip',
    icon: Lightbulb,
    color: 'bg-violet-50 text-violet-700 border-violet-200',
    description: 'Share a helpful mental health insight',
  },
  seasonal_relevance: {
    label: 'Seasonal',
    icon: Calendar,
    color: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Timely content for the current season',
  },
  community_engagement: {
    label: 'Engagement',
    icon: UsersIcon,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Spark a conversation with your community',
  },
};

const CTA_STYLES: Record<string, string> = {
  Book: 'bg-[#23864f] text-white',
  Call: 'bg-emerald-600 text-white',
  'Learn More': 'bg-gray-100 text-gray-700',
};

export default function GbpPostsClient() {
  const [posts, setPosts] = useState<GbpPost[]>([]);
  const [history, setHistory] = useState<GbpPost[]>([]);
  const [generating, setGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/gbp-posts/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data.posts || []);
      }
    } catch (err) {
      console.error('Failed to load GBP history:', err);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const generatePosts = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/gbp-posts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error('Generation failed');
      const data = await res.json();
      setPosts(data.posts || []);
      loadHistory();
      toast.success('3 fresh GBP posts generated!');
    } catch {
      toast.error('Failed to generate posts. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const copyPost = async (post: GbpPost) => {
    try {
      await navigator.clipboard.writeText(post.text);
      setCopiedId(post.id);
      toast.success('Post copied! Paste it in your Google Business Profile.');
      setTimeout(() => setCopiedId(null), 3000);
    } catch {
      toast.error('Failed to copy. Please select and copy manually.');
    }
  };

  const currentMonth = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#23864f]" />
            GBP Post Generator
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            AI-crafted posts optimized for Google Business Profile · {currentMonth}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            className="text-gray-600"
          >
            <Clock className="h-4 w-4 mr-1" />
            {showHistory ? 'Hide' : 'View'} History ({history.length})
          </Button>
          <Button
            onClick={generatePosts}
            disabled={generating}
            className="bg-[#23864f] hover:bg-[#23864f]/90 text-white"
          >
            {generating ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-2" />Generate Posts</>
            )}
          </Button>
        </div>
      </div>

      {/* Best Practices Tip */}
      {posts.length === 0 && !showHistory && (
        <Card className="border-[#23864f]/20 bg-[#23864f]/5">
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-[#23864f]/10 p-2 mt-0.5">
                <Lightbulb className="h-5 w-5 text-[#23864f]" />
              </div>
              <div>
                <h4 className="font-medium text-gray-900 mb-1">Why Post on Google Business Profile?</h4>
                <p className="text-sm text-gray-600 mb-3">
                  76% of “near me” searches lead to a business visit within 24 hours. Regular GBP posts signal
                  an active practice to Google, boosting your local search ranking.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs font-medium text-[#23864f] mb-1">Optimal Length</p>
                    <p className="text-xs text-gray-600">150–300 characters, value front-loaded in first 80</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs font-medium text-[#23864f] mb-1">Posting Cadence</p>
                    <p className="text-xs text-gray-600">1–2 posts per week for maximum local SEO impact</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-gray-100">
                    <p className="text-xs font-medium text-[#23864f] mb-1">Best Practice</p>
                    <p className="text-xs text-gray-600">Always include a CTA button (Book, Call, Learn More)</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generated Posts */}
      <AnimatePresence mode="wait">
        {posts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700">Fresh Posts — Pick your favorite</p>
              <Button variant="ghost" size="sm" onClick={generatePosts} disabled={generating}>
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${generating ? 'animate-spin' : ''}`} />
                Regenerate
              </Button>
            </div>
            <div className="grid gap-4">
              {posts.map((post, i) => {
                const config = CATEGORY_CONFIG[post.category] || CATEGORY_CONFIG.educational_tip;
                const Icon = config.icon;
                return (
                  <motion.div
                    key={post.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <Card className="border border-gray-200 hover:border-[#23864f]/30 transition-colors">
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={config.color}>
                              <Icon className="h-3 w-3 mr-1" />
                              {config.label}
                            </Badge>
                            <span className="text-xs text-gray-400">{post.angle}</span>
                          </div>
                          <span className={`text-xs font-mono ${
                            post.charCount > 300 ? 'text-red-500' :
                            post.charCount < 150 ? 'text-amber-500' : 'text-emerald-600'
                          }`}>
                            {post.charCount} chars
                          </span>
                        </div>

                        <p className="text-gray-800 text-[15px] leading-relaxed mb-4 whitespace-pre-wrap">
                          {post.text}
                        </p>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">Suggested CTA:</span>
                            <Badge className={CTA_STYLES[post.cta] || CTA_STYLES['Learn More']}>
                              {post.cta}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyPost(post)}
                              className={copiedId === post.id ? 'border-emerald-300 text-emerald-600' : ''}
                            >
                              {copiedId === post.id ? (
                                <><CheckCircle2 className="h-3.5 w-3.5 mr-1" />Copied!</>
                              ) : (
                                <><Copy className="h-3.5 w-3.5 mr-1" />Copy Post</>
                              )}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>

            {/* Direct link to GBP */}
            <Card className="bg-gray-50 border-dashed border-gray-300">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-700">Ready to post?</p>
                  <p className="text-xs text-gray-500">Copy your favorite post above, then paste it into your GBP dashboard.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open('https://business.google.com/posts', '_blank')}
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1" />
                  Open GBP Dashboard
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History */}
      <AnimatePresence>
        {showHistory && history.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-gray-500" />
                  Post History
                </CardTitle>
                <CardDescription>Your previously generated GBP posts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {history.slice(0, 12).map((post) => {
                  const config = CATEGORY_CONFIG[post.category] || CATEGORY_CONFIG.educational_tip;
                  return (
                    <div
                      key={post.id}
                      className="flex items-start justify-between gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className={`text-[10px] ${config.color}`}>
                            {config.label}
                          </Badge>
                          <span className="text-[10px] text-gray-400">
                            {new Date(post.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 line-clamp-2">{post.text}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                        onClick={() => copyPost(post)}
                      >
                        {copiedId === post.id ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {showHistory && history.length === 0 && (
        <FirstTimeExperience
          icon={Globe}
          iconBg="bg-green-100"
          iconColor="text-green-700"
          title="Boost Your Google Business Profile"
          whatDescription="Generate SEO-optimized posts for your Google Business Profile. Regular posting signals to Google that your practice is active, improving your local search ranking."
          communityCounter="5,600+"
          communityCounterLabel="GBP posts created by PMHNPs"
          socialProofStat="3x more profile views"
          socialProofLabel="for practices that post weekly to GBP"
          ctaLabel="Generate Your First Posts"
          onCtaClick={() => { setShowHistory(false); }}
          quickSteps={[
            { icon: Sparkles, label: 'AI-Written Content', description: 'Posts crafted for your specialty with GBP best practices' },
            { icon: Calendar, label: 'Seasonal Angles', description: 'Timely topics like mental health awareness months' },
            { icon: Eye, label: 'Local SEO Boost', description: 'Each post signals activity to Google\'s algorithm' },
          ]}
          timeEstimate="~10 seconds to generate 3 optimized posts"
        />
      )}
    </div>
  );
}
