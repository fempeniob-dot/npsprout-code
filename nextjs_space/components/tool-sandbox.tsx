'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { trackEvent } from '@/lib/track-event';
import type { LockedFeatureInfo } from '@/lib/feature-access';
import {
  Eye, GraduationCap, ArrowRight, Sparkles, Lock,
  FileText, Star, MessageSquare, Wand2, Crown,
} from 'lucide-react';

// Features that support sandbox preview mode
export const SANDBOXABLE_FEATURES = ['bio-generator', 'reviews', 'referrals'];

interface ToolSandboxProps {
  info: LockedFeatureInfo;
}

/* ─── Bio Generator Preview ─── */
function BioPreview() {
  const [generated, setGenerated] = useState(false);
  const sampleBio = `Dr. Sarah Chen is a licensed clinical psychologist specializing in anxiety disorders and cognitive behavioral therapy. With over 8 years of experience, she provides compassionate, evidence-based care to adults navigating life transitions, workplace stress, and relationship challenges. Her warm, collaborative approach helps clients build resilience and develop practical coping strategies for lasting change.`;

  const handleGenerate = () => {
    trackEvent('sandbox', 'preview_generated', { tool: 'bio-generator' });
    setGenerated(true);
  };

  return (
    <div className="space-y-4">
      <div className="bg-muted/30 rounded-xl p-5 border border-border/50">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Sample Bio Preview</span>
          <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800">
            Preview
          </Badge>
        </div>
        {!generated ? (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">See how the AI Bio Generator crafts a compelling professional bio tailored to your specialty and style.</div>
            <Button onClick={handleGenerate} size="sm" variant="outline" className="gap-2">
              <Wand2 className="w-3.5 h-3.5" />
              Generate Sample Bio
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-foreground/80">
              {sampleBio.substring(0, 180)}...
            </p>
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-muted/60 rounded-b-lg" />
              <p className="text-sm leading-relaxed text-foreground/40 blur-[2px]">
                {sampleBio.substring(180)}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Lock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Full bio available after unlocking</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Review Booster Preview ─── */
function ReviewPreview() {
  const [showTemplate, setShowTemplate] = useState(false);

  const handlePreview = () => {
    trackEvent('sandbox', 'preview_generated', { tool: 'reviews' });
    setShowTemplate(true);
  };

  return (
    <div className="space-y-4">
      <div className="bg-muted/30 rounded-xl p-5 border border-border/50">
        <div className="flex items-center gap-2 mb-3">
          <Star className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Review Request Template</span>
          <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800">
            Preview
          </Badge>
        </div>
        {!showTemplate ? (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">Preview a sample review request message you can send to patients to boost your online reputation.</div>
            <Button onClick={handlePreview} size="sm" variant="outline" className="gap-2">
              <MessageSquare className="w-3.5 h-3.5" />
              See Sample Template
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-background rounded-lg p-4 border text-sm space-y-2">
              <p className="font-medium text-foreground">Subject: Your feedback matters to us</p>
              <p className="text-foreground/80">Hi [Patient Name],</p>
              <p className="text-foreground/80">Thank you for choosing our practice for your care. We truly value your experience and would love to hear your feedback.</p>
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background" />
                <p className="text-foreground/40 blur-[2px]">If you have a moment, we'd appreciate it if you could share your experience by leaving a review on Google...</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Full templates & automation after unlocking</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Referral Builder Preview ─── */
function ReferralPreview() {
  const [showPreview, setShowPreview] = useState(false);

  const handlePreview = () => {
    trackEvent('sandbox', 'preview_generated', { tool: 'referrals' });
    setShowPreview(true);
  };

  return (
    <div className="space-y-4">
      <div className="bg-muted/30 rounded-xl p-5 border border-border/50">
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Referral Pipeline Preview</span>
          <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800">
            Preview
          </Badge>
        </div>
        {!showPreview ? (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">See how the Referral Builder helps you track and nurture professional referral relationships.</div>
            <Button onClick={handlePreview} size="sm" variant="outline" className="gap-2">
              <Eye className="w-3.5 h-3.5" />
              Preview Pipeline
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {['Identified', 'Contacted', 'Active'].map((stage, i) => (
                <div key={stage} className="bg-background rounded-lg p-3 border text-center">
                  <div className="text-lg font-bold text-primary">{[3, 1, 0][i]}</div>
                  <div className="text-[10px] text-muted-foreground">{stage}</div>
                </div>
              ))}
            </div>
            <div className="bg-background rounded-lg p-3 border">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Dr. Example Contact</div>
                  <div className="text-xs text-muted-foreground">Family Medicine • Sample</div>
                </div>
                <Badge variant="secondary" className="text-[10px]">Identified</Badge>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Build your real pipeline after unlocking</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const SANDBOX_PREVIEWS: Record<string, () => JSX.Element> = {
  'bio-generator': BioPreview,
  'reviews': ReviewPreview,
  'referrals': ReferralPreview,
};

export function ToolSandbox({ info }: ToolSandboxProps) {
  const PreviewComponent = SANDBOX_PREVIEWS[info.feature];

  // Track that the sandbox was viewed
  useEffect(() => {
    trackEvent('sandbox', 'viewed', { tool: info.feature });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="max-w-lg w-full px-4">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="relative mx-auto w-16 h-16 mb-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 border border-primary/10 flex items-center justify-center">
              <Eye className="w-7 h-7 text-primary/70" />
            </div>
            <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-900/40 border-2 border-background flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <h2 className="text-xl font-bold text-foreground mb-1">{info.label} Preview</h2>
          <p className="text-sm text-muted-foreground">Take it for a spin below — then do one quick lesson to unlock the full tool</p>
        </div>

        {/* Preview Card */}
        <Card className="mb-5 border-primary/10 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Eye className="w-4 h-4 text-primary" />
              Interactive Preview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {PreviewComponent && <PreviewComponent />}
          </CardContent>
        </Card>

        {/* Unlock CTA — one quick lesson unlocks the full tool */}
        {info.unlockMethod === 'course' && (
          <div className="bg-primary/5 rounded-xl p-5 border border-primary/10 text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary mb-2">
              <GraduationCap className="w-4 h-4" />
              Unlock in one quick lesson
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Finish just the <span className="font-medium text-foreground">first lesson</span> of
              {' '}<span className="font-medium text-foreground">"{info.courseTitle}"</span> — about 3 minutes — and this tool is yours. No full course required.
            </p>
            <Link href={info.firstLessonSlug ? `/learning/${info.courseSlug}/${info.firstLessonSlug}` : `/learning/${info.courseSlug}`}>
              <Button
                className="gap-2 min-h-[44px] touch-manipulation"
                onClick={() => trackEvent('sandbox', 'quick_lesson_clicked', { tool: info.feature, course: info.courseSlug })}
              >
                <GraduationCap className="w-4 h-4" />
                Do the 3-min lesson
                <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        )}

        {info.unlockMethod === 'milestone' && (
          <div className="bg-primary/5 rounded-xl p-5 border border-primary/10 text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary mb-2">
              <Sparkles className="w-4 h-4" />
              Milestone Unlock
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Complete <span className="font-medium text-foreground">{info.coursesRequired} courses</span> to unlock
            </p>
            <Link href="/learning">
              <Button className="gap-2">
                <GraduationCap className="w-4 h-4" />
                Go to Academy
                <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        )}

        {/* Pro shortcut */}
        {info.unlockMethod !== 'pro' && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mt-4">
            <Crown className="w-3 h-3" />
            <span>Or <Link href="/settings" className="text-primary hover:underline font-medium">upgrade to Pro</Link> for instant access</span>
          </div>
        )}
      </div>
    </div>
  );
}
