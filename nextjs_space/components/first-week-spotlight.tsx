'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Target, Users, FileText, Sparkles, ArrowRight, CheckCircle2,
  Globe, Star, MessageSquare, Zap, PartyPopper, X, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface SpotlightFeature {
  day: number;
  title: string;
  subtitle: string;
  stat: string;
  icon: any;
  color: string;
  bg: string;
  href: string;
  cta: string;
}

const SPOTLIGHT_SEQUENCE: SpotlightFeature[] = [
  {
    day: 1,
    title: 'Daily Marketing Moves',
    subtitle: 'Complete bite-sized marketing tasks every day to build momentum',
    stat: 'Users who complete 3 moves in their first week retain at 5x the rate',
    icon: Target,
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-950/20',
    href: '/dashboard',
    cta: 'Start Today\'s Moves',
  },
  {
    day: 2,
    title: 'AI Bio Generator',
    subtitle: 'Create a professional bio that speaks to patients, not colleagues',
    stat: 'Professional bios help patients choose you over generic profiles',
    icon: Sparkles,
    color: 'text-purple-600',
    bg: 'bg-purple-50 dark:bg-purple-950/20',
    href: '/bio-generator',
    cta: 'Generate Your Bio',
  },
  {
    day: 3,
    title: 'Referral Network Builder',
    subtitle: 'Track and nurture relationships with referring providers',
    stat: 'PMHNPs who track 5+ contacts see first referrals in 60 days',
    icon: Users,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 dark:bg-emerald-950/20',
    href: '/referrals',
    cta: 'Add Your First Contact',
  },
  {
    day: 4,
    title: 'Outreach Templates',
    subtitle: 'Professional email and letter templates pre-loaded with your info',
    stat: 'Template-based outreach gets 3x more responses than cold emails',
    icon: FileText,
    color: 'text-amber-600',
    bg: 'bg-amber-50 dark:bg-amber-950/20',
    href: '/templates',
    cta: 'Browse Templates',
  },
  {
    day: 5,
    title: 'Community Groups',
    subtitle: 'Discover local provider groups and professional communities',
    stat: '67% of referrals come from providers you\'ve met in professional groups',
    icon: MessageSquare,
    color: 'text-teal-600',
    bg: 'bg-teal-50 dark:bg-teal-950/20',
    href: '/community-groups',
    cta: 'Find Groups Near You',
  },
  {
    day: 6,
    title: 'Google Business Posts',
    subtitle: 'Create Google Business posts that boost your local search visibility',
    stat: 'Practices that post weekly see 3x more Google profile views',
    icon: Globe,
    color: 'text-green-600',
    bg: 'bg-green-50 dark:bg-green-950/20',
    href: '/gbp-posts',
    cta: 'Create Your First Post',
  },
  {
    day: 7,
    title: REVIEW_TASKS.review_request.title,
    subtitle: REVIEW_TASKS.review_request.text,
    stat: REVIEW_TASKS.review_request.why,
    icon: Star,
    color: 'text-orange-600',
    bg: 'bg-orange-50 dark:bg-orange-950/20',
    href: REVIEW_CHAT_HREF,
    cta: REVIEW_BUTTON,
  },
];

export function FirstWeekSpotlight() {
  const { data: session } = useSession() || {};
  const [userDay, setUserDay] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [graduated, setGraduated] = useState(false);

  useEffect(() => {
    if (!session?.user) return;

    // Check localStorage for dismissal of today's spotlight
    const today = new Date().toISOString().split('T')[0];
    const dismissedDate = typeof window !== 'undefined' ? localStorage.getItem('spotlight_dismissed_date') : null;
    if (dismissedDate === today) {
      setDismissed(true);
    }

    // Calculate user's day number
    const fetchUserDay = async () => {
      try {
        const res = await fetch('/api/profile');
        if (!res.ok) return;
        const data = await res.json();
        const createdAt = data?.createdAt || data?.user?.createdAt;
        if (!createdAt) return;
        const created = new Date(createdAt);
        const now = new Date();
        const diffMs = now.getTime() - created.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1; // Day 1 = signup day
        if (diffDays > 7) {
          setGraduated(true);
        } else {
          setUserDay(diffDays);
        }
      } catch {
        // fail silently
      }
    };
    fetchUserDay();
  }, [session]);

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== 'undefined') {
      const today = new Date().toISOString().split('T')[0];
      localStorage.setItem('spotlight_dismissed_date', today);
    }
  };

  if (!userDay || dismissed || graduated) return null;

  const spotlight = SPOTLIGHT_SEQUENCE.find(s => s.day === userDay) || SPOTLIGHT_SEQUENCE[0];
  const SpotIcon = spotlight.icon;
  const progress = (userDay / 7) * 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6"
    >
      <Card className="overflow-hidden">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] font-semibold gap-1 bg-primary/5 border-primary/20 text-primary">
                <Calendar className="w-3 h-3" />
                Day {userDay} of 7
              </Badge>
              <span className="text-[11px] text-muted-foreground">Today's Feature Spotlight</span>
            </div>
            <button onClick={handleDismiss} className="text-muted-foreground hover:text-foreground transition-colors p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-start gap-3">
            <div className={`w-11 h-11 rounded-xl ${spotlight.bg} flex items-center justify-center flex-shrink-0`}>
              <SpotIcon className={`w-5 h-5 ${spotlight.color}`} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-sm">{spotlight.title}</h4>
              <p className="text-xs text-muted-foreground mt-0.5">{spotlight.subtitle}</p>
              <p className="text-[11px] text-primary/80 font-medium mt-1.5 flex items-center gap-1">
                <Zap className="w-3 h-3" /> {spotlight.stat}
              </p>
            </div>
            <Link href={spotlight.href} className="flex-shrink-0">
              <Button size="sm" className="gap-1 text-xs shadow-sm">
                {spotlight.cta} <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>

          {/* Week progress bar */}
          <div className="mt-3 pt-3 border-t">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-muted-foreground">Your first week</span>
              <span className="text-[10px] text-muted-foreground">{userDay}/7 features explored</span>
            </div>
            <div className="flex gap-1">
              {SPOTLIGHT_SEQUENCE.map((s, i) => {
                const SIcon = s.icon;
                const isPast = i + 1 < userDay;
                const isCurrent = i + 1 === userDay;
                return (
                  <div
                    key={s.day}
                    className={`flex-1 h-1.5 rounded-full transition-colors ${
                      isPast ? 'bg-green-500' : isCurrent ? 'bg-primary' : 'bg-muted'
                    }`}
                    title={`Day ${s.day}: ${s.title}`}
                  />
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
