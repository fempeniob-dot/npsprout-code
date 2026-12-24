'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import { useActor } from '@/components/actor-preview';
import { useFeatureAccess } from '@/hooks/use-feature-access';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CalendarCheck } from 'lucide-react';
import { CONCIERGE_BOOKING_URL } from '@/lib/journey';

const EMBED_URL = 'https://calendar.google.com/calendar/appointments/schedules/AcZssZ2dodl64Te2vV8jaxZPTL6W_CwoA9jZZ1cXVX6msedDBZm3uEQ69Fh8rV1gBqr4O4KRS8N3V94V?gv=true';
const DELAY_MS = 3 * 60 * 1000;

function blocked() {
  return document.visibilityState !== 'visible' || !document.hasFocus() ||
    Boolean(document.querySelector('[data-coach-tour-root], [data-coach-blocker], [role="dialog"], [role="alertdialog"]')) ||
    Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable="true"], [role="textbox"]'));
}

export function DeferredBuildHelp() {
  const { data: session } = useSession() || {};
  const { actor, switching } = useActor();
  const { journey } = useFeatureAccess();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [booking, setBooking] = useState(false);
  const [calendarLoaded, setCalendarLoaded] = useState(false);
  const userId = session?.user?.id;
  const preview = actor === 'free_new_user';
  const user = session?.user as { plan?: string; signupSource?: string; onboardingStage?: string } | undefined;
  const eligible = Boolean(userId && !switching && (actor === 'self' || preview) && user?.plan === 'free' && user.signupSource !== 'academy' && user.onboardingStage === 'completed' && journey && journey.stage <= 2 && !pathname?.includes('onboarding'));

  useEffect(() => {
    setOpen(false);
    setBooking(false);
    setCalendarLoaded(false);
  }, [userId, actor]);

  useEffect(() => {
    if (!eligible || !userId) { setOpen(false); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const controller = new AbortController();
    const key = `build_help_${userId}_${preview ? 'preview' : 'self'}`;
    let elapsed = 0;
    let lastTick = performance.now();
    let lastActivity = lastTick;
    let claiming = false;
    let claimed = false;
    let finished = false;
    const activity = () => { lastActivity = performance.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
    events.forEach(event => window.addEventListener(event, activity, { passive: true }));
    const persist = () => {
      try { sessionStorage.setItem(`${key}_elapsed`, String(elapsed)); }
      catch (error) { console.error('[build-help] Could not save timer:', error); }
    };
    async function start() {
      try {
        if (preview && sessionStorage.getItem(`${key}_seen`)) return;
        elapsed = Math.max(0, Math.min(DELAY_MS, Number(sessionStorage.getItem(`${key}_elapsed`)) || 0));
        if (!preview) {
          const res = await fetch('/api/build-help', { signal: controller.signal });
          if (!res.ok) throw new Error(`Build help eligibility failed (${res.status})`);
          if (!(await res.json()).eligible || cancelled) return;
        }
        if (cancelled) return;
        lastTick = performance.now();
        timer = setInterval(async () => {
          const now = performance.now();
          const delta = Math.min(1500, now - lastTick);
          lastTick = now;
          if (cancelled || finished || claiming || blocked() || now - lastActivity > 60000) return;
          elapsed = Math.min(DELAY_MS, elapsed + delta);
          persist();
          if (elapsed < DELAY_MS) return;
          claiming = true;
          try {
            if (!claimed) {
              if (preview) {
                if (sessionStorage.getItem(`${key}_seen`)) { finished = true; return; }
                sessionStorage.setItem(`${key}_seen`, '1');
                claimed = true;
              } else {
                const res = await fetch('/api/build-help', { method: 'POST', signal: controller.signal });
                if (!res.ok) throw new Error(`Build help claim failed (${res.status})`);
                claimed = Boolean((await res.json()).show);
                if (!claimed) { finished = true; return; }
              }
            }
            // A guide/dialog may have opened during the request. Wait for it to finish.
            if (!cancelled && !blocked()) { setOpen(true); finished = true; }
          } catch (error) {
            if (!cancelled) console.error('[build-help] Could not offer help:', error);
            finished = true;
          } finally { claiming = false; }
        }, 1000);
      } catch (error) {
        if (!cancelled) console.error('[build-help] Could not start timer:', error);
      }
    }
    void start();
    return () => {
      cancelled = true;
      controller.abort();
      if (timer) clearInterval(timer);
      persist();
      events.forEach(event => window.removeEventListener(event, activity));
    };
  }, [eligible, userId, preview]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-coach-blocker="build-help" className={booking ? 'w-[calc(100%-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto' : 'max-w-md'}>
        <DialogHeader>
          <DialogTitle>{booking ? 'Book your free website build call' : 'Want a hand?'}</DialogTitle>
          <DialogDescription>{booking ? 'Choose a time with our Client Success Manager without leaving the app.' : 'Keep exploring on your own, or let us build your practice website for you, free.'}</DialogDescription>
        </DialogHeader>
        {!booking ? <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="min-h-11 gap-2" onClick={() => setBooking(true)}><CalendarCheck className="h-4 w-4" /> Yes, help me build it</Button>
          <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>I’ll keep exploring</Button>
        </div> : <>
          {!calendarLoaded && <p role="status" className="text-sm text-muted-foreground">Loading the booking calendar…</p>}
          <iframe src={EMBED_URL} title="Book a free website build call" className="h-[60dvh] min-h-[360px] w-full rounded-xl border-0 bg-white" onLoad={() => setCalendarLoaded(true)} onError={() => { console.error('[build-help] Calendar failed to load'); setCalendarLoaded(true); }} />
          <a href={CONCIERGE_BOOKING_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Calendar not loading? Open it in a new tab.</a>
        </>}
      </DialogContent>
    </Dialog>
  );
}
