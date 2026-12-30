'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  X, ChevronRight, ChevronLeft, HelpCircle,
  Users, CreditCard, Star, BarChart3, Globe, PenTool,
  UserPlus, Sparkles, TrendingUp, MessageSquare, Heart, Share2,
  Zap, MapPin, FileText, BookOpen, Target, Wand2, Layout,
  Eye, Search, Brain, Compass, Lightbulb, Calendar, Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { tourAutoplayAllowed, claimTourAutoplay, requestTourReplay, consumeTourReplay } from '@/lib/tour-autoplay';

export interface TourStep {
  title: string;
  description: string;
  icon: any;
  iconColor: string;
  iconBg: string;
}

export interface TourConfig {
  pageTitle: string;
  steps: TourStep[];
  ctaLabel: string;
  ctaHref?: string;
  gradient: string;
}

export const TOURS: Record<string, TourConfig> = {
  listings: {
    pageTitle: 'Directory Listings',
    gradient: 'from-[#23864f]/10 via-[#23864f]/5 to-transparent',
    steps: [
      {
        title: 'See where you already show up',
        description: 'Run a visibility audit — we search Google the way a patient would and show which directories already list you and which do not.',
        icon: Search,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'One profile, written once',
        description: 'Your copy pack is drafted from your practice profile and trimmed to each directory\'s character limits. Copy each field with one tap.',
        icon: FileText,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Every account stays in your name',
        description: 'You claim each listing yourself in minutes, or on Pro we handle the hard ones (Google, Apple, Bing) as a manager on your account — never as the owner.',
        icon: Shield,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
    ],
    ctaLabel: 'Run my visibility audit',
  },
  referrals: {
    pageTitle: 'Referrals',
    gradient: 'from-violet-500/10 via-violet-500/5 to-transparent',
    steps: [
      {
        title: 'Build Your Referral Network',
        description: 'Add therapists, PCPs, and specialists you want to receive referrals from. Each contact is a potential partnership.',
        icon: UserPlus,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Track Every Relationship',
        description: 'Move contacts through 4 stages: To Contact → Contacted → Warm → Referring. AI generates follow-up messages at each stage.',
        icon: TrendingUp,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
      {
        title: 'Let AI Write Your Outreach',
        description: 'Click any contact to get AI-generated intro emails, follow-ups, and meeting requests tailored to their specialty.',
        icon: Sparkles,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
    ],
    ctaLabel: 'Add Your First Contact',
  },
  'card-orders': {
    pageTitle: 'Handwritten Cards',
    gradient: 'from-amber-500/10 via-orange-500/5 to-transparent',
    steps: [
      {
        title: 'Cards That Get Opened',
        description: 'Send real handwritten cards to referral partners. Tangible touchpoints build relationships that emails can\'t.',
        icon: CreditCard,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
      {
        title: '98% Open Rate',
        description: 'Handwritten cards get opened 98% of the time vs. 20% for emails. One card can be worth months of follow-up emails.',
        icon: Star,
        iconColor: 'text-yellow-600',
        iconBg: 'bg-yellow-100 dark:bg-yellow-900/30',
      },
      {
        title: 'Choose & Customize',
        description: 'Pick a card style, personalize the message with AI, and we handle printing and mailing. Cards arrive in 3-5 business days.',
        icon: PenTool,
        iconColor: 'text-rose-600',
        iconBg: 'bg-rose-100 dark:bg-rose-900/30',
      },
    ],
    ctaLabel: 'Browse Card Styles',
  },
  reviews: {
    pageTitle: 'Reviews',
    gradient: 'from-green-500/10 via-emerald-500/5 to-transparent',
    steps: [
      {
        title: 'Turn Happy Patients Into Reviews',
        description: 'Generate professional, HIPAA-compliant review request messages you can text, email, or hand to patients.',
        icon: MessageSquare,
        iconColor: 'text-green-600',
        iconBg: 'bg-green-100 dark:bg-green-900/30',
      },
      {
        title: '20+ Reviews = 3× More Calls',
        description: 'Google reviews directly impact local search visibility. Practices with 20+ reviews get 3× more phone calls from search.',
        icon: Star,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
      {
        title: 'AI-Powered Review Responses',
        description: 'Paste any review and get a professional response in seconds. Responding to reviews boosts your profile\'s ranking.',
        icon: Sparkles,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
    ],
    ctaLabel: 'Generate Review Request',
  },
  analytics: {
    pageTitle: 'My Results',
    gradient: 'from-indigo-500/10 via-violet-500/5 to-transparent',
    steps: [
      {
        title: 'See What\'s Working',
        description: 'Track your daily marketing activity, referral pipeline progress, and lead sources — all in one view.',
        icon: BarChart3,
        iconColor: 'text-indigo-600',
        iconBg: 'bg-indigo-100 dark:bg-indigo-900/30',
      },
      {
        title: 'Set Monthly Goals',
        description: 'Define targets for contacts, actions, and leads. Progress bars show exactly where you stand vs. your goals.',
        icon: TrendingUp,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
      {
        title: 'Spot Trends Early',
        description: 'Anomaly alerts notify you if activity drops 50%+ below last month. Catch and fix dips before they hurt growth.',
        icon: Star,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
    ],
    ctaLabel: 'Explore Your Data',
  },
  'community-groups': {
    pageTitle: 'Community Groups',
    gradient: 'from-pink-500/10 via-rose-500/5 to-transparent',
    steps: [
      {
        title: 'Find Your People',
        description: 'Discover Facebook groups, forums, and professional communities where PMHNPs connect, learn, and refer.',
        icon: Heart,
        iconColor: 'text-pink-600',
        iconBg: 'bg-pink-100 dark:bg-pink-900/30',
      },
      {
        title: 'Networking = Referrals',
        description: '67% of professional referrals originate from personal relationships. Active community members get 2× more referrals.',
        icon: Users,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Save & Track Groups',
        description: 'Bookmark groups you join, rate them, and track which communities generate the most value for your practice.',
        icon: Star,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
    ],
    ctaLabel: 'Browse Groups',
  },
  'psych-today': {
    pageTitle: 'Psychology Today',
    gradient: 'from-yellow-500/10 via-amber-500/5 to-transparent',
    steps: [
      {
        title: 'Optimize Your PT Profile',
        description: 'Psychology Today is where 80% of therapy clients search first. Your profile is your #1 patient-facing asset — let\'s make it shine.',
        icon: Star,
        iconColor: 'text-yellow-600',
        iconBg: 'bg-yellow-100 dark:bg-yellow-900/30',
      },
      {
        title: 'ZIP Code Rotation',
        description: 'Appear in search results for multiple ZIP codes. This strategy can 3× your profile views by reaching adjacent areas.',
        icon: MapPin,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'AI-Powered Headlines & Bios',
        description: 'Generate patient-attracting headlines and bios that rank higher in search. The AI tailors content to your specialties.',
        icon: Sparkles,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
    ],
    ctaLabel: 'Start Optimizing',
  },
  'bio-generator': {
    pageTitle: 'Write My Bio',
    gradient: 'from-purple-500/10 via-fuchsia-500/5 to-transparent',
    steps: [
      {
        title: 'Professional Bios in 30 Seconds',
        description: 'Generate polished, platform-ready bios for Psychology Today, LinkedIn, your website, and more — powered by AI.',
        icon: FileText,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
      {
        title: 'Tone & Platform Optimized',
        description: 'Choose between warm, clinical, or professional tones. Each bio is optimized for the character limits and style of your target platform.',
        icon: Target,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'SEO Keywords Included',
        description: 'Every bio comes with suggested keywords and optimization tips to help patients find you in directory searches.',
        icon: Search,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
    ],
    ctaLabel: 'Generate Your First Bio',
  },
  'website-builder': {
    pageTitle: 'My Website',
    gradient: 'from-violet-500/10 via-violet-500/5 to-transparent',
    steps: [
      {
        title: 'Start With a First Draft',
        description: 'Pick a look and answer a few short questions. Webster then makes the first draft of your practice website.',
        icon: Globe,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Tell Webster What to Change',
        description: 'Say what you want in your own words, or circle the part of the page you mean.',
        icon: Wand2,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
      {
        title: 'You Decide When It Goes Live',
        description: 'Changes stay in your draft until you choose Put it live.',
        icon: Eye,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
    ],
    ctaLabel: 'Start Building',
  },
  'daily-moves': {
    pageTitle: 'Today’s Plan',
    gradient: 'from-emerald-500/10 via-violet-500/5 to-transparent',
    steps: [
      {
        title: 'Your Daily Marketing Plan',
        description: 'Each day, you get 6 personalized marketing actions based on your goals. Complete them to build your practice — just 15 minutes a day.',
        icon: Calendar,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
      {
        title: 'Streaks & Rewards',
        description: 'Build streaks for bonus point multipliers. The longer your streak, the bigger the rewards — plus surprise bonuses along the way.',
        icon: Zap,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
      {
        title: 'Personalized to Your Goals',
        description: 'Moves are prioritized based on your marketing challenge. Focused on referrals? You\'ll see more outreach tasks. Visibility? More content tasks.',
        icon: Compass,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
    ],
    ctaLabel: 'See Today\'s Moves',
  },
  'market-intel': {
    pageTitle: 'Market Intelligence',
    gradient: 'from-violet-500/10 via-violet-500/5 to-transparent',
    steps: [
      {
        title: 'Know Your Market',
        description: 'Enter your ZIP code to get a complete market analysis — population, income demographics, and competitor density.',
        icon: MapPin,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Opportunity Score',
        description: 'See an AI-calculated opportunity score for your area. High population + high income + low competition = high opportunity.',
        icon: Target,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
      {
        title: 'Competitor Insights',
        description: 'View nearby providers, their ratings, and specialties. Use this intel to differentiate your practice positioning.',
        icon: Search,
        iconColor: 'text-orange-600',
        iconBg: 'bg-orange-100 dark:bg-orange-900/30',
      },
    ],
    ctaLabel: 'Analyze My Market',
  },
  templates: {
    pageTitle: 'Template Library',
    gradient: 'from-rose-500/10 via-pink-500/5 to-transparent',
    steps: [
      {
        title: 'Professional Templates Ready to Use',
        description: 'Access pre-written outreach emails, referral letters, intake scripts, and marketing checklists — all tailored for psychiatric NPs.',
        icon: FileText,
        iconColor: 'text-rose-600',
        iconBg: 'bg-rose-100 dark:bg-rose-900/30',
      },
      {
        title: 'AI Auto-Fill Your Details',
        description: 'Click the magic wand on any template to instantly fill in your name, specialties, insurance, and contact info from your profile.',
        icon: Wand2,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
      {
        title: 'Copy & Customize',
        description: 'Each template is a starting point. Copy it, customize it to your voice, and use it for real outreach, follow-ups, and marketing.',
        icon: Layout,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
    ],
    ctaLabel: 'Browse Templates',
  },
  'growth-guide': {
    pageTitle: 'Playbook',
    gradient: 'from-violet-500/10 via-emerald-500/5 to-transparent',
    steps: [
      {
        title: 'Your Marketing Playbook',
        description: 'The Playbook walks you through every tool in the platform — what it does, why it matters, and how to use it effectively.',
        icon: BookOpen,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Step-by-Step Strategies',
        description: 'Each section includes actionable strategies with difficulty ratings and time estimates, so you can start with quick wins.',
        icon: Lightbulb,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-100 dark:bg-amber-900/30',
      },
      {
        title: 'Track Your Progress',
        description: 'Expand sections as you complete them. Your progress is saved, so you always know what\'s next on your growth journey.',
        icon: TrendingUp,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
    ],
    ctaLabel: 'Start Learning',
  },
  'social-content': {
    pageTitle: 'Social Content Studio',
    gradient: 'from-violet-500/10 via-purple-500/5 to-transparent',
    steps: [
      {
        title: 'AI-Powered Social Posts',
        description: 'Generate engaging posts for LinkedIn, Instagram, Facebook, and more — tailored to mental health professionals.',
        icon: Share2,
        iconColor: 'text-violet-600',
        iconBg: 'bg-violet-100 dark:bg-violet-900/30',
      },
      {
        title: 'Consistency = 3× Visibility',
        description: 'Practices that post weekly on social media see 3× more profile views. AI makes consistent posting effortless.',
        icon: TrendingUp,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/30',
      },
      {
        title: 'Copy, Customize, Post',
        description: 'Each generated post comes ready to use. Copy it, tweak if needed, and paste directly into your platform.',
        icon: Sparkles,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-100 dark:bg-purple-900/30',
      },
    ],
    ctaLabel: 'Create Your First Post',
  },
  'launch-center': {
    pageTitle: 'Go Live',
    gradient: 'from-[#23864f]/10 via-[#23864f]/5 to-transparent',
    steps: [
      {
        title: 'Check everything once, before launch',
        description: '16 one-time checks cover your website, contact details and listings. Each one says what is missing and either fixes it or drafts a fix for you to approve.',
        icon: Shield,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'The same details everywhere',
        description: 'Your name, address and phone come from Practice Info. 62 to 63% of consumers avoid a business when its online info is wrong (BrightLocal), so every mismatch is flagged before you go live.',
        icon: MapPin,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Go live, then stay healthy',
        description: 'One confirm sheet shows exactly what will publish. After launch, a weekly visibility health check tells you when something drifts, and Pause lets you stop new patients or close for a while without losing a listing.',
        icon: TrendingUp,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
    ],
    ctaLabel: 'Run my launch checks',
  },
  'content-studio': {
    pageTitle: 'Content Studio',
    gradient: 'from-[#23864f]/10 via-[#23864f]/5 to-transparent',
    steps: [
      {
        title: 'Nothing goes public without you',
        description: 'Every AI draft (posts, blog articles, Google updates and launch copy fixes) lands in one review queue. You approve it, edit it or send it back with a note.',
        icon: Shield,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Safety checks on every draft',
        description: 'Drafts are checked for patient details, outcome promises, facts that contradict Practice Info and crisis topics without 988. Blockers cannot be dismissed.',
        icon: Eye,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Show up where patients look',
        description: '88% of patients research a provider online even after a referral (Doctor.com). Approved posts go on your calendar, and blog articles publish on your website with a "Reviewed by" line.',
        icon: Calendar,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
    ],
    ctaLabel: 'Review my drafts',
  },
  'content-planner': {
    pageTitle: 'Planner',
    gradient: 'from-[#23864f]/10 via-[#23864f]/5 to-transparent',
    steps: [
      {
        title: 'Facebook and Instagram in one calendar',
        description: 'Connect your Page and Instagram professional account, then see every draft, scheduled and posted item by week or month. Each week carries a theme, every post wears an intent (Book, Trust, Educate, Community), and card colours mean review state. Drag a post to another day to move it.',
        icon: Calendar,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Write once, preview both',
        description: 'Create a post, Reel or Story, change the text per network if you like, and see how it looks on each before it goes out. Guardrails are always on (no PHI, no guarantees, facts match Practice Info, 988 on crisis topics) and nothing publishes 10 PM–6 AM unless you allow it for that one post.',
        icon: Eye,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Approved posts stay approved',
        description: 'Posts approved in Content Studio arrive ready to schedule with their text locked. Fill this week drops them into open active-hour slots, the Sunday reminder tells you what is waiting, and your posting streak rolls into the Growth Score.',
        icon: Shield,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
    ],
    ctaLabel: 'Plan my week',
  },
  'smart-rotation': {
    pageTitle: 'Smart Rotation',
    gradient: 'from-[#23864f]/10 via-[#23864f]/5 to-transparent',
    steps: [
      {
        title: 'Two areas, one fair test',
        description: 'Psychology Today lets you list extra areas. Your best area stays as the anchor, and the second slot tests one new ZIP each cycle.',
        icon: MapPin,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Demand picks what to try, results pick what to keep',
        description: 'About 137 million Americans live in mental health shortage areas, and only 26.4% of need is met (HRSA via KFF). Tests aim at high-demand ZIPs and only ZIPs that bring inquiries stay.',
        icon: Target,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
      {
        title: 'Your address never moves',
        description: 'Your office address and Google profile stay fixed. Only listing areas change, only in states you are licensed in, and you approve each swap unless you turn on auto.',
        icon: Shield,
        iconColor: 'text-[#23864f]',
        iconBg: 'bg-[#23864f]/10',
      },
    ],
    ctaLabel: 'Set up rotation',
  },
};

function getStorageKey(tourId: string) {
  return `feature_tour_${tourId}_completed`;
}

export function FeatureTour({ tourId, onCtaClick }: { tourId: string; onCtaClick?: () => void }) {
  const [visible, setVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const tour = TOURS[tourId];

  useEffect(() => {
    if (!tour) return;
    // Explicit replay always wins; otherwise only ONE tour auto-shows app-wide.
    if (consumeTourReplay(tourId)) {
      setVisible(true);
      return;
    }
    const completed = typeof window !== 'undefined' && localStorage.getItem(getStorageKey(tourId));
    if (!completed && tourAutoplayAllowed()) {
      claimTourAutoplay();
      setVisible(true);
    }
  }, [tourId, tour]);

  if (!tour || !visible) return null;

  const step = tour.steps[currentStep];
  const StepIcon = step.icon;
  const isLast = currentStep === tour.steps.length - 1;
  const isFirst = currentStep === 0;

  const handleDismiss = () => {
    setVisible(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem(getStorageKey(tourId), 'true');
    }
  };

  const handleNext = () => {
    if (isLast) {
      handleDismiss();
      onCtaClick?.();
    } else {
      setDirection(1);
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (!isFirst) {
      setDirection(-1);
      setCurrentStep(prev => prev - 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={`relative overflow-hidden border-primary/20 shadow-sm bg-gradient-to-r ${tour.gradient}`}>
        <button
          onClick={handleDismiss}
          className="absolute top-3 right-3 p-1 rounded-full hover:bg-muted/80 transition-colors z-10"
          aria-label="Dismiss guide"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-4">
            {/* Step Icon */}
            <div className={`flex-shrink-0 w-10 h-10 rounded-xl ${step.iconBg} flex items-center justify-center`}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <StepIcon className={`w-5 h-5 ${step.iconColor}`} />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pr-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentStep}
                  initial={{ opacity: 0, x: direction * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -20 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Step {currentStep + 1} of {tour.steps.length}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold leading-tight">{step.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                </motion.div>
              </AnimatePresence>

              {/* Navigation */}
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-1">
                  {tour.steps.map((_, i) => (
                    <div
                      key={i}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        i === currentStep
                          ? 'w-6 bg-primary'
                          : i < currentStep
                          ? 'w-1.5 bg-primary/40'
                          : 'w-1.5 bg-muted-foreground/20'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {!isFirst && (
                    <Button variant="ghost" size="sm" onClick={handlePrev} className="h-7 px-2 text-xs">
                      <ChevronLeft className="w-3 h-3 mr-1" /> Back
                    </Button>
                  )}
                  <Button size="sm" onClick={handleNext} className="h-7 px-3 text-xs">
                    {isLast ? tour.ctaLabel : 'Next'}
                    {!isLast && <ChevronRight className="w-3 h-3 ml-1" />}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/** Small help button to replay the tour after dismissal */
export function TourReplayButton({ tourId }: { tourId: string }) {
  const [canReplay, setCanReplay] = useState(false);

  useEffect(() => {
    const completed = typeof window !== 'undefined' && localStorage.getItem(getStorageKey(tourId));
    setCanReplay(!!completed);
  }, [tourId]);

  if (!canReplay) return null;

  const handleReplay = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(getStorageKey(tourId));
      requestTourReplay(tourId);
      window.location.reload();
    }
  };

  return (
    <button
      onClick={handleReplay}
      className="p-1.5 rounded-full hover:bg-muted transition-colors"
      title="Replay page guide"
    >
      <HelpCircle className="w-4 h-4 text-muted-foreground" />
    </button>
  );
}