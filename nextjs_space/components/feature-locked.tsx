'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Lock, GraduationCap, Crown, BookOpen, ArrowRight, Sparkles, Clock, Bell, Check, Compass } from 'lucide-react';
import type { LockedFeatureInfo } from '@/lib/feature-access';

interface FeatureLockedProps {
  info: LockedFeatureInfo;
  featureIcon?: React.ReactNode;
}

// Coming-soon variant: same screen, three edits. The tool's real description
// stays verbatim; the unlock block becomes "Learn it now" (the Academy course
// that teaches it); a second block points at the closest live tool; and the
// Pro upsell is removed because Pro cannot unlock a tool that has not shipped.
function ComingSoonScreen({ info }: { info: LockedFeatureInfo }) {
  const storageKey = `notify_${info.feature}`;
  const [notified, setNotified] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try { if (localStorage.getItem(storageKey) === '1') setNotified(true); } catch {}
  }, [storageKey]);

  const notifyMe = async () => {
    if (notified || saving) return;
    setSaving(true);
    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [{ eventType: 'coming_soon_interest', eventName: info.feature, page: info.href }] }),
      });
      try { localStorage.setItem(storageKey, '1'); } catch {}
      setNotified(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="max-w-lg w-full px-4">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 mb-5">
            <Clock className="w-3.5 h-3.5" />
            {info.arrives ?? 'Coming soon'}
          </div>
          <h2 className="text-2xl font-bold text-foreground mb-3 font-display">{info.label}</h2>
          <p className="text-muted-foreground leading-relaxed mb-8">{info.description}</p>
        </div>

        {/* Learn it now */}
        <div className="rounded-2xl border border-[#23864f]/15 bg-gradient-to-br from-[#23864f]/[0.06] to-transparent p-5 mb-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#23864f] dark:text-violet-300 mb-1.5">
            <GraduationCap className="w-4 h-4" />
            Learn it now
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Take <span className="font-medium text-foreground">{info.courseTitle}</span> in the Growth Academy today.
            When {info.label} arrives it unlocks for you automatically, and you will already know how to use it.
          </p>
          <Link href={`/learning/${info.courseSlug}`}>
            <Button className="gap-2 min-h-[44px] w-full sm:w-auto bg-[#23864f] hover:bg-[#063a5a] touch-manipulation">
              <BookOpen className="w-4 h-4" />
              Open the course
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {/* Do the closest thing today */}
        {info.closest && info.closest.length > 0 && (
          <div className="rounded-2xl border border-border/70 bg-card p-5 mb-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-3">
              <Compass className="w-4 h-4 text-emerald-600" />
              Do the closest thing today
            </div>
            <div className="space-y-3">
              {info.closest.map((c) => (
                <div key={c.href + c.label} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <p className="text-sm text-muted-foreground flex-1">{c.note}</p>
                  <Link href={c.href} className="shrink-0">
                    <Button variant="outline" size="sm" className="gap-1.5 min-h-[40px] w-full sm:w-auto">
                      {c.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-center">
          <button
            type="button"
            onClick={notifyMe}
            disabled={notified || saving}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-100 min-h-[40px] px-3 transition-colors"
          >
            {notified ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Bell className="w-3.5 h-3.5" />}
            {notified ? 'We will let you know when it is ready' : 'Tell me when it is ready'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FeatureLocked({ info, featureIcon }: FeatureLockedProps) {
  if (info.unlockMethod === 'coming-soon') return <ComingSoonScreen info={info} />;
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="max-w-md w-full text-center px-4">
        {/* Lock icon with pulse */}
        <div className="relative mx-auto w-20 h-20 mb-6">
          <div className="absolute inset-0 rounded-2xl bg-primary/5 animate-pulse" />
          <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/10 flex items-center justify-center">
            <Lock className="w-8 h-8 text-primary/60" />
          </div>
        </div>

        <h2 className="text-xl font-bold text-foreground mb-2">{info.label}</h2>
        <p className="text-muted-foreground mb-6">{info.description}</p>

        {/* Unlock method — one quick lesson unlocks the tool */}
        {info.unlockMethod === 'course' && (
          <div className="bg-primary/5 rounded-xl p-5 mb-6 border border-primary/10">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary mb-2">
              <GraduationCap className="w-4 h-4" />
              Unlock in one quick lesson
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Just finish the <span className="font-medium text-foreground">first lesson</span> of{' '}
              <span className="font-medium text-foreground">"{info.courseTitle}"</span> — about 3 minutes — and this
              tool unlocks. No need to complete the whole course first.
            </p>
            <Link href={info.firstLessonSlug ? `/learning/${info.courseSlug}/${info.firstLessonSlug}` : `/learning/${info.courseSlug}`}>
              <Button className="gap-2 min-h-[44px] touch-manipulation">
                <BookOpen className="w-4 h-4" />
                Do the 3-min lesson
                <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        )}

        {info.unlockMethod === 'milestone' && (
          <div className="bg-primary/5 rounded-xl p-5 mb-6 border border-primary/10">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-primary mb-2">
              <Sparkles className="w-4 h-4" />
              Milestone Unlock
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Complete <span className="font-medium text-foreground">{info.coursesRequired} courses</span> in the
              Growth Academy to unlock this feature.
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

        {info.unlockMethod === 'pro' && (
          <div className="bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/20 dark:to-amber-900/10 rounded-xl p-5 mb-6 border border-amber-200/50 dark:border-amber-800/30">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2">
              <Crown className="w-4 h-4" />
              Pro Feature
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              This advanced feature is available exclusively on the Pro plan.
            </p>
            <Link href="/settings">
              <Button variant="outline" className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400">
                <Crown className="w-4 h-4" />
                Upgrade to Pro
              </Button>
            </Link>
          </div>
        )}

        {/* Quick unlock shortcut */}
        {info.unlockMethod !== 'pro' && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Crown className="w-3 h-3" />
            <span>Or <Link href="/settings" className="text-primary hover:underline font-medium">upgrade to Pro</Link> for instant access to everything</span>
          </div>
        )}
      </div>
    </div>
  );
}
