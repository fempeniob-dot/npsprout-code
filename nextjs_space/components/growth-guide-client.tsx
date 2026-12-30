'use client';

import { useState } from 'react';
import { useAgentChat } from '@/hooks/use-agent-chat';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  BookOpen, Target, Users, Star, MessageSquare, TrendingUp,
  Mail, Search, Globe, Sparkles, ChevronRight, ChevronDown,
  Clock, CheckCircle2, Zap, ArrowRight, Play, Lightbulb,
  Shield, Heart, BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { FeatureTour } from '@/components/feature-tour';
import { CoachTour, GuideMeButton } from '@/components/coach-tour';
import Link from 'next/link';

interface GuideSection {
  id: string;
  title: string;
  subtitle: string;
  icon: any;
  time: string;
  benefit: string;
  difficulty: 'Easy' | 'Medium' | 'Advanced';
  linkedPage: string;
  steps: { title: string; description: string; action?: string }[];
  whyItWorks: string;
  proTip?: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'daily-moves',
    title: 'Daily Marketing Moves',
    subtitle: 'Your 15-minute daily growth engine',
    icon: Target,
    time: '10–15 min/day',
    benefit: 'Practices that do small daily actions grow 3× faster than those that do monthly bursts',
    difficulty: 'Easy',
    linkedPage: '/dashboard',
    steps: [
      { title: 'Open your dashboard', description: 'Each day, you get 3–5 small marketing tasks tailored to where you are in your growth journey.', action: 'Go to Daily Moves' },
      { title: 'Complete each move', description: 'Each task takes 2–5 minutes. Tap the button, follow the prompt, mark it done. That\'s it.' },
      { title: 'Build your streak', description: 'Consecutive days build a streak. Streaks unlock levels and keep momentum — the #1 predictor of practice growth.' },
      { title: 'Watch your points grow', description: 'Every completed move earns points. Points aren\'t just gamification — they track your actual marketing effort over time.' },
    ],
    whyItWorks: 'Marketing is like exercise — small daily consistency beats intense occasional bursts. 15 minutes a day compounds into a full practice in 90 days.',
    proTip: 'The best time to do your moves is first thing in the morning before patient hours. Set a recurring calendar block.',
  },
  {
    id: 'referral-builder',
    title: 'Referral Network Builder',
    subtitle: 'Your professional relationship CRM',
    icon: Users,
    time: '20 min setup, then 5 min/week',
    benefit: '73% of new patients come from provider referrals — this is your highest-ROI channel',
    difficulty: 'Easy',
    linkedPage: '/referrals',
    steps: [
      { title: 'Discover nearby providers', description: 'Use the built-in search to find therapists, PCPs, and specialists near your practice. We pull from Google\'s database.', action: 'Open Referral Builder' },
      { title: 'Add contacts to your pipeline', description: 'Click "Add to Contacts" on any provider. They enter your pipeline at the "To Contact" stage.' },
      { title: 'Follow the Seven Touches', description: 'Each contact gets a guided outreach sequence. The system tells you exactly what to do next and when.' },
      { title: 'Move contacts through stages', description: 'As relationships develop: To Contact → Contacted → Warm → Referring. Each stage has specific actions.' },
      { title: 'Let AI write your outreach', description: 'The AI Follow-Up Coach drafts personalized messages for each contact based on their specialty and your shared interests.' },
    ],
    whyItWorks: 'Referral relationships are built on consistency, not grand gestures. The Seven Touches method ensures you stay top-of-mind without being pushy.',
    proTip: 'Start with 5 contacts. It\'s better to deeply engage 5 people than to spray-and-pray 50.',
  },
  {
    id: 'pt-optimizer',
    title: 'Psychology Today Optimizer',
    subtitle: 'Maximize your #1 online listing',
    icon: Star,
    time: '15 min setup, refresh monthly',
    benefit: 'An optimized PT profile can increase inquiries by 40–60%',
    difficulty: 'Easy',
    linkedPage: '/psych-today',
    steps: [
      { title: 'Generate your profile copy', description: 'AI writes all three PT narrative boxes, optimized for search and connection. You just review and copy.' },
      { title: 'Respect the character limits', description: 'Box 1: 640 chars, Box 2: 360 chars, Box 3: 360 chars. Our generator stays within limits automatically.' },
      { title: 'Copy and paste to PT', description: 'Click "Copy" for each box, then paste directly into your Psychology Today profile editor.' },
      { title: 'Refresh monthly', description: 'PT\'s algorithm rewards fresh profiles. We\'ll remind you when it\'s time to refresh.' },
    ],
    whyItWorks: 'Psychology Today is the #1 directory patients use to find therapists. A well-written profile that speaks to the reader\'s pain (not your resume) converts dramatically better.',
    proTip: 'Lead with empathy in Box 1. "If you\'re struggling with..." beats "I am a board-certified..." every time.',
  },
  {
    id: 'review-requests',
    title: 'Google reviews',
    subtitle: REVIEW_TASKS.review_request.title,
    icon: Star,
    time: '5 minutes',
    benefit: REVIEW_TASKS.review_request.why,
    difficulty: 'Easy',
    linkedPage: REVIEW_CHAT_HREF,
    steps: [
      { title: 'Open your Business Profile on Google', description: 'Copy your review link there.' },
      { title: 'Write one neutral message', description: 'Leave out anything about care or treatment, and offer nothing in return.' },
      { title: 'Share it with every patient the same way', description: 'Do not choose only patients you think are happy.' },
      { title: 'Reply on Google', description: 'Keep it short and polite. Never say or suggest that the person is your patient.' },
    ],
    whyItWorks: 'People who look for care often read reviews and replies before they decide.',
    proTip: 'Not sure how to start? Sprout can walk you through it.',
  },
  {
    id: 'community-groups',
    title: 'Community Group Strategy',
    subtitle: 'Establish thought leadership in online communities',
    icon: MessageSquare,
    time: '10 min/week',
    benefit: 'One valuable post in the right Facebook group can generate 5–10 referral conversations',
    difficulty: 'Medium',
    linkedPage: '/community-groups',
    steps: [
      { title: 'Add groups you belong to', description: 'Track the Facebook groups, LinkedIn groups, and online communities where your ideal referral partners hang out.' },
      { title: 'Get AI-generated content', description: 'Our AI creates platform-appropriate posts — conversational for Facebook, professional for LinkedIn. Never salesy.' },
      { title: 'Copy and post', description: 'Copy the content, open the group, paste, and post. The AI even adds UTM tracking so you can measure results.' },
      { title: 'Track engagement', description: 'Note which posts get responses. Over time, you\'ll see which topics and groups drive the most interest.' },
    ],
    whyItWorks: 'Online communities are where providers ask for recommendations. Being a helpful, visible presence means you\'re the first name that comes to mind.',
  },
  {
    id: 'market-intelligence',
    title: 'Market Intelligence',
    subtitle: 'Know your competitive landscape',
    icon: Search,
    time: '5 min to run, updates automatically',
    benefit: 'Understanding your market helps you position yourself in underserved niches',
    difficulty: 'Easy',
    linkedPage: '/market-intelligence',
    steps: [
      { title: 'Enter your ZIP code', description: 'We analyze your local market using Census data and provider directories.' },
      { title: 'See the competitive landscape', description: 'How many providers are in your area? What\'s the population-to-provider ratio? Where are the gaps?' },
      { title: 'Discover referral targets', description: 'Nearby providers appear as potential referral partners. Add them to your CRM with one click.' },
      { title: 'Find your niche', description: 'See what specialties are saturated and which are underserved. Position yourself accordingly.' },
    ],
    whyItWorks: 'Most providers choose their niche based on training, not market demand. Aligning your marketing with actual gaps in care makes every effort more effective.',
  },
  {
    id: 'ai-bio',
    title: 'AI Bio Generator',
    subtitle: 'Professional copy in 60 seconds',
    icon: Sparkles,
    time: '60 seconds per generation',
    benefit: 'A well-written bio is your 24/7 sales pitch — it works while you sleep',
    difficulty: 'Easy',
    linkedPage: '/bio-generator',
    steps: [
      { title: 'Choose your platform', description: 'Psychology Today, LinkedIn, your website, or Google Business — each has different formats and limits.' },
      { title: 'Select tone and focus', description: 'Warm and empathetic? Clinical and evidence-based? Choose what fits your brand.' },
      { title: 'Generate and review', description: 'AI creates a professional bio using your practice details. Review it, tweak if needed.' },
      { title: 'Copy and use anywhere', description: 'One click copies the text. Paste it wherever you need a professional bio.' },
    ],
    whyItWorks: 'Most clinicians struggle to write about themselves. AI removes the blank-page problem and gives you a professional starting point in seconds.',
  },
  {
    id: 'physical-mail',
    title: 'Handwritten Letter Outreach',
    subtitle: 'Stand out with physical, tangible introductions',
    icon: Mail,
    time: '60 seconds to send',
    benefit: 'Physical mail has a 90% open rate vs. 20% for email — it gets noticed',
    difficulty: 'Easy',
    linkedPage: '/referrals',
    steps: [
      { title: 'Select a referral contact', description: 'Choose someone from your pipeline who you want to make a strong first impression on.' },
      { title: 'Preview the letter', description: 'AI generates a warm, professional introduction letter personalized to the recipient.' },
      { title: 'Send with one click', description: 'The letter is printed in handwritten-style font and physically mailed via USPS. You never touch a printer.' },
      { title: 'Track delivery', description: 'See when the letter was mailed and estimated delivery date. Activity auto-logged in your CRM.' },
    ],
    whyItWorks: 'In an age of email overload, a physical letter stands out. Studies show handwritten-style letters have 300% higher response rates than digital outreach.',
    proTip: 'Best for first introductions to high-value referral targets — PCPs, established therapists, and specialists in your area.',
  },
];

const DIFFICULTY_COLORS: Record<string, string> = {
  Easy: 'bg-green-100 text-green-700',
  Medium: 'bg-amber-100 text-amber-700',
  Advanced: 'bg-violet-100 text-violet-700',
};

export function GrowthGuideClient() {
  const chat = useAgentChat();
  const [expandedSection, setExpandedSection] = useState<string | null>('daily-moves');
  const [completedGuides, setCompletedGuides] = useState<Set<string>>(new Set());

  const toggleSection = (id: string) => {
    setExpandedSection(expandedSection === id ? null : id);
  };

  const markAsRead = (id: string) => {
    setCompletedGuides(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const progress = Math.round((completedGuides.size / GUIDE_SECTIONS.length) * 100);

  return (
    <div className="space-y-6">
      <FeatureTour tourId="growth-guide" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            Playbook
          </h1>
          <p className="text-muted-foreground mt-1">Learn how each tool helps you grow your practice — and how easy it is to use</p>
        </div>
        <GuideMeButton tourId="growth-guide-read" className="self-start shrink-0" />
        <CoachTour tourId="growth-guide-read" />
      </div>

      {/* Progress Card */}
      <Card data-coach="gg-progress" className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
        <CardContent className="py-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Your Learning Progress</span>
            </div>
            <span className="text-sm text-muted-foreground">{completedGuides.size} of {GUIDE_SECTIONS.length} guides reviewed</span>
          </div>
          <Progress value={progress} className="h-2" />
          {progress === 100 && (
            <p className="text-xs text-primary mt-2 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> You\'ve reviewed all guides! You\'re ready to grow.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Quick Start Banner */}
      <Card className="border-dashed">
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Lightbulb className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">The 15-Minute Rule</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Every feature in this platform is designed to take less than 15 minutes. Most take under 60 seconds. 
                You didn\'t go to school for marketing — so we made marketing take almost no time at all.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Guide Sections */}
      <div className="space-y-3">
        {GUIDE_SECTIONS.map((section, sectionIndex) => {
          const isExpanded = expandedSection === section.id;
          const isCompleted = completedGuides.has(section.id);
          const Icon = section.icon;

          return (
            <Card key={section.id} className={`transition-all duration-200 ${isExpanded ? 'ring-1 ring-primary/30 shadow-md' : 'hover:shadow-sm'}`}>
              {/* Header Row */}
              <div
                role="region"
                data-coach={sectionIndex === 0 ? 'gg-first' : undefined}
                onClick={() => toggleSection(section.id)}
                className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isCompleted ? 'bg-green-100' : 'bg-primary/10'}`}>
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                    ) : (
                      <Icon className="w-5 h-5 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{section.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{section.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="outline" className={`text-[10px] ${DIFFICULTY_COLORS[section.difficulty]}`}>
                    {section.difficulty}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    <Clock className="w-2.5 h-2.5 mr-1" />{section.time}
                  </Badge>
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 space-y-4">
                      <Separator />

                      {/* Benefit Banner */}
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <p className="text-xs font-medium text-green-800 flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5" />
                          Why this matters
                        </p>
                        <p className="text-xs text-green-700 mt-0.5">{section.benefit}</p>
                      </div>

                      {/* Step-by-Step */}
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">How It Works</p>
                        <div className="space-y-3">
                          {section.steps.map((step, idx) => (
                            <div key={idx} className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <span className="text-xs font-bold text-primary">{idx + 1}</span>
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-medium">{step.title}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Why It Works */}
                      <div className="bg-muted/50 rounded-lg p-3">
                        <p className="text-xs font-medium flex items-center gap-1.5 mb-1">
                          <Heart className="w-3.5 h-3.5 text-primary" />
                          The Science Behind It
                        </p>
                        <p className="text-xs text-muted-foreground">{section.whyItWorks}</p>
                      </div>

                      {/* Pro Tip */}
                      {section.proTip && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                          <p className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
                            <Lightbulb className="w-3.5 h-3.5" />
                            Pro Tip
                          </p>
                          <p className="text-xs text-amber-700 mt-0.5">{section.proTip}</p>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div data-coach="gg-actions" className="flex items-center gap-2 pt-1">
                        {(chat || section.linkedPage !== REVIEW_CHAT_HREF) && (
                          <Link href={section.linkedPage}>
                            <Button size="sm" className="text-xs h-8">
                              <Play className="w-3 h-3 mr-1.5" /> {section.linkedPage === REVIEW_CHAT_HREF ? REVIEW_BUTTON : 'Try It Now'}
                            </Button>
                          </Link>
                        )}
                        {!isCompleted && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs h-8"
                            onClick={(e) => { e.stopPropagation(); markAsRead(section.id); }}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1.5" /> Mark as Reviewed
                          </Button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <Card className="bg-[#23864f] text-white">
        <CardContent className="py-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-sm">Ready to start growing?</p>
              <p className="text-xs text-white/70 mt-0.5">Your first Daily Moves are waiting. 15 minutes is all it takes.</p>
            </div>
            <Link href="/dashboard">
              <Button variant="secondary" size="sm" className="text-xs">
                Start Your Moves <ArrowRight className="w-3 h-3 ml-1" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
