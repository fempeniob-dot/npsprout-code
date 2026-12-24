'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, CheckCircle2, ArrowRight, Play, Pause, RotateCcw,
  MapPin, Star, Globe, Users, ThumbsUp, GraduationCap,
  Sparkles, Mail, PenLine, Search, Loader2, TrendingUp,
  ChevronLeft, ChevronRight, Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ProductDemoProps {
  onClose: () => void;
  onSignUp: () => void;
}

/* ------------------------------------------------------------------ */
/*  Scene definitions — each scene auto-plays a short animated story  */
/* ------------------------------------------------------------------ */

interface SceneLine {
  text: string;
  icon?: 'search' | 'mail' | 'pen' | 'star' | 'check' | 'spark' | 'map' | 'globe' | 'users' | 'grad';
  result?: boolean; // highlighted outcome line
}

interface Scene {
  id: string;
  chip: number | null; // index of the tool chip this scene completes (null = intro/results)
  badge: string;
  title: string;
  subtitle: string;
  color: string;
  lines: SceneLine[];
  holdMs?: number;
}

const TOOL_CHIPS = [
  { id: 'google', label: 'Get Found on Google', short: 'Google', icon: MapPin },
  { id: 'pt', label: 'Psychology Today', short: 'Psych Today', icon: Star },
  { id: 'website', label: 'Website', short: 'Website', icon: Globe },
  { id: 'referrals', label: 'Referrals', short: 'Referrals', icon: Users },
  { id: 'reviews', label: 'Reviews', short: 'Reviews', icon: ThumbsUp },
  { id: 'academy', label: 'Growth Academy', short: 'Academy', icon: GraduationCap },
];

const LINE_MS = 1900; // time per checklist line
const HOLD_MS = 1600; // pause on completed scene before advancing

const SCENES: Scene[] = [
  {
    id: 'intro',
    chip: null,
    badge: 'Your Marketing Team',
    title: 'Push One Button. Watch Your Marketing Work.',
    subtitle: 'This 90-second demo runs itself — sit back and watch six tools grow one practice, together.',
    color: '#23864f',
    lines: [
      { text: 'You see patients. It handles the marketing.', icon: 'spark' },
      { text: 'Six tools. One simple daily plan. 15 minutes.', icon: 'check' },
      { text: "Here's what a day on autopilot looks like…", icon: 'spark', result: true },
    ],
    holdMs: 1200,
  },
  {
    id: 'google',
    chip: 0,
    badge: 'Tool 1 of 6',
    title: 'Get Found on Google',
    subtitle: 'Patients search "psychiatric NP near me" every day. This makes sure they find you.',
    color: '#23864f',
    lines: [
      { text: 'Scanning your Google Business Profile…', icon: 'search' },
      { text: 'Photos, hours & services filled in for you', icon: 'check' },
      { text: 'Weekly update posted — Google loves fresh activity', icon: 'check' },
      { text: 'Result: you start climbing local search rankings', icon: 'map', result: true },
    ],
  },
  {
    id: 'pt',
    chip: 1,
    badge: 'Tool 2 of 6',
    title: 'Psychology Today, Optimized',
    subtitle: 'Your profile is your storefront. We tune it against the competitors in your ZIP.',
    color: '#1c6d41',
    lines: [
      { text: 'Analyzing nearby PMHNP profiles in your area…', icon: 'search' },
      { text: 'AI rewrites your opening statement to connect', icon: 'pen' },
      { text: 'Adds the exact specialties patients search for', icon: 'check' },
      { text: 'Result: more profile views become phone calls', icon: 'star', result: true },
    ],
  },
  {
    id: 'website',
    chip: 2,
    badge: 'Tool 3 of 6',
    title: 'A Website — Built For You',
    subtitle: 'No web designer. No tech skills. Pick a template and your site assembles itself.',
    color: '#23864f',
    lines: [
      { text: 'Choose a template designed for PMHNPs', icon: 'globe' },
      { text: 'Your bio, services & credentials auto-filled', icon: 'pen' },
      { text: 'Publishing your site…', icon: 'spark' },
      { text: 'Result: a professional website, live in minutes', icon: 'globe', result: true },
    ],
  },
  {
    id: 'referrals',
    chip: 3,
    badge: 'Tool 4 of 6',
    title: 'Referrals on Autopilot',
    subtitle: 'Prospecting, follow-up, even real handwritten cards — the whole relationship, handled.',
    color: '#059669',
    lines: [
      { text: 'Prospecting: finding therapists & PCPs near your ZIP…', icon: 'search' },
      { text: 'Dr. Sarah Chen, LCSW — added to your pipeline', icon: 'users' },
      { text: 'Auto follow-up: intro email sent, reminder scheduled', icon: 'mail' },
      { text: 'A real handwritten card is printed & mailed for you', icon: 'pen' },
      { text: '"Happy to send referrals your way" — Dr. Chen replied', icon: 'check', result: true },
    ],
  },
  {
    id: 'reviews',
    chip: 4,
    badge: 'Tool 5 of 6',
    title: 'Reviews Without the Awkward Ask',
    subtitle: 'Happy patients want to help — we make asking effortless and compliant.',
    color: '#d97706',
    lines: [
      { text: 'Friendly review request sent after a great visit', icon: 'mail' },
      { text: 'New 5-star review comes in ★★★★★', icon: 'star' },
      { text: 'Result: your reputation compounds on autopilot', icon: 'star', result: true },
    ],
  },
  {
    id: 'academy',
    chip: 5,
    badge: 'Tool 6 of 6',
    title: 'You Always Know the Next Move',
    subtitle: 'Growth Academy + your daily plan mean zero guesswork, ever.',
    color: '#23864f',
    lines: [
      { text: 'Each morning: 3 simple moves, picked for your goals', icon: 'check' },
      { text: 'Short plain-English lessons explain the "why"', icon: 'grad' },
      { text: 'Result: 15 focused minutes a day — that\'s it', icon: 'spark', result: true },
    ],
  },
  {
    id: 'results',
    chip: null,
    badge: 'The Payoff',
    title: 'What Your First 90 Days Can Look Like',
    subtitle: 'All six tools, working together — while you focus on patients.',
    color: '#23864f',
    lines: [
      { text: 'Weeks 1–2 · Profiles polished, website live', icon: 'globe' },
      { text: 'Month 1 · First referral conversations begin', icon: 'users' },
      { text: 'Month 2 · Google & Psychology Today visibility rising', icon: 'map' },
      { text: 'Month 3 · Steady referrals, growing reviews', icon: 'star' },
      { text: 'A practice that grows itself — 15 min/day', icon: 'spark', result: true },
    ],
    holdMs: 60000, // stay on results
  },
];

const LINE_ICONS = {
  search: Search,
  mail: Mail,
  pen: PenLine,
  star: Star,
  check: CheckCircle2,
  spark: Sparkles,
  map: MapPin,
  globe: Globe,
  users: Users,
  grad: GraduationCap,
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ProductDemo({ onClose, onSignUp }: ProductDemoProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0); // number of lines revealed in current scene
  const [playing, setPlaying] = useState(true);
  const [completedChips, setCompletedChips] = useState<boolean[]>(Array(TOOL_CHIPS.length).fill(false));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scene = SCENES[sceneIdx];
  const isLastScene = sceneIdx === SCENES.length - 1;
  const sceneDone = lineIdx >= scene.lines.length;

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const goToScene = useCallback((idx: number, opts?: { keepPlaying?: boolean }) => {
    clearTimer();
    const target = Math.max(0, Math.min(SCENES.length - 1, idx));
    setSceneIdx(target);
    setLineIdx(0);
    // mark chips for all scenes before the target as completed
    setCompletedChips(() => {
      const next = Array(TOOL_CHIPS.length).fill(false);
      SCENES.slice(0, target).forEach((s) => { if (s.chip !== null) next[s.chip] = true; });
      return next;
    });
    if (opts?.keepPlaying === false) setPlaying(false);
  }, []);

  const restart = useCallback(() => {
    goToScene(0);
    setPlaying(true);
  }, [goToScene]);

  // Auto-play engine
  useEffect(() => {
    clearTimer();
    if (!playing) return;

    if (!sceneDone) {
      timerRef.current = setTimeout(() => setLineIdx((i) => i + 1), lineIdx === 0 ? 700 : LINE_MS);
    } else {
      // scene finished — check off its chip, then advance
      if (scene.chip !== null) {
        setCompletedChips((prev) => {
          if (prev[scene.chip as number]) return prev;
          const next = [...prev];
          next[scene.chip as number] = true;
          return next;
        });
      }
      if (!isLastScene) {
        timerRef.current = setTimeout(() => {
          setSceneIdx((s) => s + 1);
          setLineIdx(0);
        }, scene.holdMs ?? HOLD_MS);
      } else {
        setPlaying(false);
      }
    }
    return clearTimer;
  }, [playing, sceneIdx, lineIdx, sceneDone, isLastScene, scene]);

  // Overall progress (0..1) across all lines of all scenes
  const totalLines = SCENES.reduce((a, s) => a + s.lines.length, 0);
  const doneLines = SCENES.slice(0, sceneIdx).reduce((a, s) => a + s.lines.length, 0) + Math.min(lineIdx, scene.lines.length);
  const progress = Math.round((doneLines / totalLines) * 100);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.98 }}
        transition={{ type: 'spring', damping: 26, stiffness: 300 }}
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 pt-4 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#23864f] flex items-center justify-center flex-shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 leading-tight">Watch It Work</p>
              <p className="text-[11px] text-gray-500 leading-tight truncate">90-second demo · plays itself</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close demo"
            className="w-11 h-11 -mr-1 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-gray-100">
          <motion.div
            className="h-full bg-[#23864f]"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>

        {/* Tool chips — your marketing team */}
        <div className="px-3 sm:px-5 pt-3">
          <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
            {TOOL_CHIPS.map((chip, i) => {
              const Icon = chip.icon;
              const done = completedChips[i];
              const active = scene.chip === i;
              const sceneForChip = SCENES.findIndex((s) => s.chip === i);
              return (
                <button
                  key={chip.id}
                  onClick={() => { goToScene(sceneForChip); setPlaying(true); }}
                  aria-label={chip.label}
                  className={`flex flex-col items-center gap-1 rounded-lg py-1.5 px-0.5 transition-all min-h-[48px] ${
                    active ? 'bg-[#23864f]/10 ring-1 ring-[#23864f]/30' : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="relative">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                      done ? 'bg-emerald-100 text-emerald-600' : active ? 'bg-[#23864f] text-white' : 'bg-gray-100 text-gray-400'
                    }`}>
                      {done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                  <span className={`text-[9px] sm:text-[10px] leading-tight text-center font-medium ${
                    done ? 'text-emerald-600' : active ? 'text-[#23864f]' : 'text-gray-400'
                  }`}>
                    {chip.short}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scene body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={scene.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.3 }}
            >
              <span
                className="inline-block text-[11px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full"
                style={{ color: scene.color, backgroundColor: `${scene.color}14` }}
              >
                {scene.badge}
              </span>
              <h3 className="mt-2 text-lg sm:text-xl font-bold text-gray-900 leading-snug">{scene.title}</h3>
              <p className="mt-1 text-[13px] sm:text-sm text-gray-500 leading-relaxed">{scene.subtitle}</p>

              {/* Animated checklist */}
              <div className="mt-4 space-y-2">
                {scene.lines.map((line, i) => {
                  const revealed = i < lineIdx;
                  const current = i === lineIdx && playing;
                  const Icon = LINE_ICONS[line.icon ?? 'check'];
                  return (
                    <motion.div
                      key={`${scene.id}-${i}`}
                      initial={false}
                      animate={{ opacity: revealed || current ? 1 : 0.28 }}
                      transition={{ duration: 0.3 }}
                      className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 ${
                        line.result && revealed
                          ? 'border-emerald-200 bg-emerald-50'
                          : revealed
                          ? 'border-gray-200 bg-white'
                          : 'border-gray-100 bg-gray-50'
                      }`}
                    >
                      <div className={`mt-0.5 flex-shrink-0 ${
                        line.result && revealed ? 'text-emerald-600' : revealed ? 'text-[#23864f]' : 'text-gray-300'
                      }`}>
                        {current ? (
                          <Loader2 className="w-[18px] h-[18px] animate-spin text-[#23864f]" />
                        ) : revealed ? (
                          line.result ? <TrendingUp className="w-[18px] h-[18px]" /> : <CheckCircle2 className="w-[18px] h-[18px]" />
                        ) : (
                          <Icon className="w-[18px] h-[18px]" />
                        )}
                      </div>
                      <p className={`text-[13px] sm:text-sm leading-snug ${
                        line.result && revealed ? 'font-semibold text-emerald-800' : revealed ? 'text-gray-800' : 'text-gray-400'
                      }`}>
                        {line.text}
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              {isLastScene && sceneDone && (
                <p className="mt-3 text-[11px] text-gray-400 leading-relaxed">
                  Illustrative timeline — every practice grows at its own pace. Consistency is what compounds.
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer controls + CTA */}
        <div className="border-t border-gray-100 px-4 sm:px-5 py-3 space-y-2.5 bg-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => goToScene(sceneIdx - 1)}
                disabled={sceneIdx === 0}
                aria-label="Previous"
                className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause demo' : 'Play demo'}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-[#23864f] text-white hover:bg-[#1c6d41] shadow-md transition-colors"
              >
                {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
              </button>
              <button
                onClick={() => { goToScene(sceneIdx + 1); setPlaying(true); }}
                disabled={isLastScene}
                aria-label="Next"
                className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                onClick={restart}
                aria-label="Restart demo"
                className="w-11 h-11 flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 transition-colors"
              >
                <RotateCcw className="w-[18px] h-[18px]" />
              </button>
            </div>
            <span className="text-[11px] text-gray-400 font-medium whitespace-nowrap">
              {sceneIdx + 1} / {SCENES.length}
            </span>
          </div>
          <Button
            onClick={onSignUp}
            className="w-full bg-[#23864f] hover:bg-[#1c6d41] text-white rounded-xl py-6 text-sm sm:text-base font-semibold shadow-lg shadow-[#23864f]/20"
          >
            Start Building My Practice Free
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
          <p className="text-center text-[11px] text-gray-400">No credit card · Ready in 60 seconds</p>
        </div>
      </motion.div>
    </motion.div>
  );
}
