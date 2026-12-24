'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import {
  ArrowRight, Sparkles, Users, TrendingUp, CheckCircle2,
  Lightbulb, type LucideIcon
} from 'lucide-react';
import Link from 'next/link';

interface QuickStep {
  icon: LucideIcon;
  label: string;
  description: string;
}

interface FirstTimeExperienceProps {
  // WHAT — one clear sentence about the page
  icon: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  title: string;
  whatDescription: string;

  // WHY — social proof stat or benefit
  socialProofStat?: string;
  socialProofLabel?: string;

  // NEXT — primary CTA
  ctaLabel: string;
  ctaHref?: string;
  onCtaClick?: () => void;

  // Optional secondary CTA
  secondaryLabel?: string;
  secondaryHref?: string;
  onSecondaryClick?: () => void;

  // Quick steps showing what users can do
  quickSteps?: QuickStep[];

  // Pro tips
  tips?: string[];

  // Time estimate
  timeEstimate?: string;

  // Community counter (aggregate stat)
  communityCounter?: string;
  communityCounterLabel?: string;
}

export function FirstTimeExperience({
  icon: Icon,
  iconBg = 'bg-[#23864f]/10',
  iconColor = 'text-[#23864f]',
  title,
  whatDescription,
  socialProofStat,
  socialProofLabel,
  ctaLabel,
  ctaHref,
  onCtaClick,
  secondaryLabel,
  secondaryHref,
  onSecondaryClick,
  quickSteps,
  tips,
  timeEstimate,
  communityCounter,
  communityCounterLabel,
}: FirstTimeExperienceProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <Card className="border-dashed border-[#23864f]/20 bg-gradient-to-br from-[#23864f]/[0.02] to-transparent overflow-hidden">
        <CardContent className="pt-8 pb-8 px-6 sm:px-8">
          <div className="max-w-lg mx-auto text-center">
            {/* Icon */}
            <div className={`w-14 h-14 rounded-2xl ${iconBg} flex items-center justify-center mx-auto mb-4`}>
              <Icon className={`w-7 h-7 ${iconColor}`} />
            </div>

            {/* WHAT — Title + Description */}
            <h3 className="font-display text-lg font-bold text-gray-900 mb-2">{title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {whatDescription}
            </p>

            {/* WHY — Social Proof */}
            {(socialProofStat || communityCounter) && (
              <div className="mt-4 flex flex-col items-center gap-2">
                {communityCounter && (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-50 border border-violet-100">
                    <Users className="w-3.5 h-3.5 text-violet-600" />
                    <span className="text-sm font-semibold text-violet-700">{communityCounter}</span>
                    {communityCounterLabel && (
                      <span className="text-xs text-violet-600">{communityCounterLabel}</span>
                    )}
                  </div>
                )}
                {socialProofStat && (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-100">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-sm font-semibold text-emerald-700">{socialProofStat}</span>
                    {socialProofLabel && (
                      <span className="text-xs text-emerald-600">{socialProofLabel}</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Quick Steps */}
            {quickSteps && quickSteps.length > 0 && (
              <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
                {quickSteps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5 p-3 rounded-lg bg-white/70 border border-gray-100">
                    <div className="w-7 h-7 rounded-lg bg-[#23864f]/5 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <step.icon className="w-3.5 h-3.5 text-[#23864f]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-900">{step.label}</p>
                      <p className="text-[10px] text-muted-foreground leading-relaxed mt-0.5">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tips */}
            {tips && tips.length > 0 && (
              <div className="mt-5 max-w-sm mx-auto space-y-1.5">
                {tips.map((tip, i) => (
                  <p key={i} className="text-xs text-muted-foreground flex items-start gap-2 text-left">
                    <Lightbulb className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </p>
                ))}
              </div>
            )}

            {/* NEXT — CTAs */}
            <div className="flex items-center justify-center gap-3 mt-6">
              {ctaHref ? (
                <Link href={ctaHref}>
                  <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] gap-1.5">
                    {ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              ) : onCtaClick ? (
                <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] gap-1.5" onClick={onCtaClick}>
                  {ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              ) : null}

              {secondaryHref ? (
                <Link href={secondaryHref}>
                  <Button variant="outline" size="sm">{secondaryLabel}</Button>
                </Link>
              ) : onSecondaryClick ? (
                <Button variant="outline" size="sm" onClick={onSecondaryClick}>{secondaryLabel}</Button>
              ) : null}
            </div>

            {/* Time Estimate */}
            {timeEstimate && (
              <p className="text-[10px] text-muted-foreground mt-3 flex items-center justify-center gap-1">
                <Sparkles className="w-3 h-3" /> {timeEstimate}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
