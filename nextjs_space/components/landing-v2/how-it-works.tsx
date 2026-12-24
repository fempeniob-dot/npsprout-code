'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { PracticeSiteMock, ReferralIntroMock, DailyTaskMock } from './product-mocks';

const STEPS = [
  {
    n: '01',
    t: 'Be easy to find',
    d: 'Answer a few questions and your practice website is live: your services, the insurance you take, the states you’re licensed in, and a way to book. Edit any line yourself, any time.',
    caption: 'Your practice website, live today',
    Visual: PracticeSiteMock,
  },
  {
    n: '02',
    t: 'Get referred',
    d: 'We show you the therapists, primary care and pediatric offices near you, and draft a short introduction for each. You read it, change what you like, and send.',
    caption: 'A referral intro, drafted for you',
    Visual: ReferralIntroMock,
  },
  {
    n: '03',
    t: 'Know what to do next',
    d: 'Each day you get one small task, sized to fit between appointments. Follow up with the clinic that replied. Ask one patient for a review. That’s it.',
    caption: 'One small task a day',
    Visual: DailyTaskMock,
  },
] as const;

const ADVANCE_MS = 6000;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-advance through the steps until the visitor interacts.
  useEffect(() => {
    if (paused || reduceMotion) return;
    timerRef.current = setInterval(() => {
      setActive((i) => (i + 1) % STEPS.length);
    }, ADVANCE_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [paused, reduceMotion]);

  const choose = (i: number) => {
    setPaused(true);
    setActive(i);
  };

  const ActiveVisual = STEPS[active].Visual;

  return (
    <section id="how" className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: heading + interactive steps */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">How it works</p>
            <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#181e25] sm:text-4xl">
              Patients come from two places. We cover both.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-[#181e25]/65">
              Most new patients either search online or get sent by another clinician. Everything here is built for one of those two.
            </p>

            <div className="mt-10 space-y-1">
              {STEPS.map((s, i) => {
                const isActive = i === active;
                return (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => choose(i)}
                    aria-pressed={isActive}
                    className={`group relative block w-full rounded-lg border-l-2 py-5 pl-5 pr-4 text-left transition-colors ${
                      isActive
                        ? 'border-[#074469] bg-white/70'
                        : 'border-[#181e25]/10 hover:border-[#181e25]/30 hover:bg-white/40'
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span className={`font-display text-sm font-semibold tabular-nums ${isActive ? 'text-[#074469]' : 'text-[#181e25]/40'}`}>{s.n}</span>
                      <div>
                        <h3 className={`font-display text-xl font-semibold tracking-tight sm:text-2xl ${isActive ? 'text-[#181e25]' : 'text-[#181e25]/70'}`}>{s.t}</h3>
                        <AnimatePresence initial={false}>
                          {isActive && (
                            <motion.p
                              initial={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                              animate={reduceMotion ? undefined : { height: 'auto', opacity: 1 }}
                              exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                              transition={{ duration: 0.28, ease: 'easeOut' }}
                              className="overflow-hidden text-base leading-relaxed text-[#181e25]/65"
                            >
                              <span className="mt-3 block max-w-[38rem]">{s.d}</span>
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                    {/* auto-advance progress bar */}
                    {isActive && !paused && !reduceMotion && (
                      <motion.span
                        key={`bar-${active}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: ADVANCE_MS / 1000, ease: 'linear' }}
                        className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-[#074469]/40"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: swapping product visual */}
          <div className="lg:col-span-6 lg:col-start-7">
            <div className="lg:sticky lg:top-28">
              <div className="relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active}
                    initial={reduceMotion ? undefined : { opacity: 0, y: 12 }}
                    animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                  >
                    <ActiveVisual />
                  </motion.div>
                </AnimatePresence>
              </div>
              <p className="mt-4 text-center text-sm text-[#181e25]/50">{STEPS[active].caption} · <span className="italic">Fictional practice</span></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
