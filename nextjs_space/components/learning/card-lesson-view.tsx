'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, CheckCircle2, AlertTriangle, Lightbulb, BookOpen,
  ExternalLink, BarChart2, User, FileText, MessageCircle, ClipboardCheck,
  ChevronDown, ChevronUp, Zap, Rocket
} from 'lucide-react';
import { trackEvent } from '@/lib/track-event';

// ─── Types ───────────────────────────────────────────────────────────
export interface ContentSection {
  type: 'intro' | 'heading' | 'text' | 'tip' | 'example' | 'warning' | 'list' | 'key_point' | 'reference' | 'scenario' | 'stat_callout' | 'choose_approach' | 'steps' | 'image' | 'knowledge_check' | 'takeaways';
  content: string;
  items?: string[];
  title?: string;
  stat?: string;
  source?: string;
  options?: { label: string; feedback: string; recommended?: boolean }[];
  stepItems?: { step: string; detail: string }[];
  src?: string;
  alt?: string;
  caption?: string;
  references?: string[];
  person?: string;
  role?: string;
  scenario?: string;
  question?: string;
  checkOptions?: { text: string; correct?: boolean; explanation: string }[];
  takeawayItems?: string[];
  cardImage?: string;
  cardImageAlt?: string;
  cardBreak?: boolean;
}

interface CardLessonViewProps {
  content: ContentSection[];
  onRequestQuiz: () => void;
  lessonCompleted: boolean;
  toolSpotlight?: string;
  toolName?: string;
  keyTakeaway?: string;
  onToolClick?: () => void;
}

// ─── Card Grouping Logic ─────────────────────────────────────────────
// Groups flat ContentSection[] into logical "cards" — one concept per screen.
// Post-processes to enforce minimum viable cards (no heading-only or single-text orphans).

// Types that are self-contained and always substantial enough for a card
const SELF_SUFFICIENT = new Set(['stat_callout', 'knowledge_check', 'choose_approach', 'scenario', 'takeaways', 'steps', 'reference']);

// Check if a card is "too thin" to stand alone
function isCardTooThin(card: ContentSection[]): boolean {
  if (card.length === 0) return true;
  // Heading-only card
  if (card.length === 1 && card[0].type === 'heading') return true;
  // Single short text (under ~80 chars) with no rich content
  if (card.length === 1 && card[0].type === 'text' && (card[0].content?.length || 0) < 80) return true;
  return false;
}

function groupIntoCards(sections: ContentSection[]): ContentSection[][] {
  const cards: ContentSection[][] = [];
  let current: ContentSection[] = [];

  const flush = () => {
    if (current.length > 0) {
      cards.push([...current]);
      current = [];
    }
  };

  // ---- Pass 1: Initial grouping ----
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];

    // Explicit card break
    if (s.cardBreak) {
      flush();
    }

    // Self-sufficient types always get their own card
    if (SELF_SUFFICIENT.has(s.type)) {
      flush();
      cards.push([s]);
      continue;
    }

    // Heading starts a new card
    if (s.type === 'heading') {
      flush();
      current.push(s);
      continue;
    }

    // Intro: start a fresh card, group with next image if present
    if (s.type === 'intro') {
      flush();
      current.push(s);
      if (i + 1 < sections.length && sections[i + 1].type === 'image') {
        current.push(sections[i + 1]);
        i++;
      }
      flush();
      continue;
    }

    // Image: attach to current card if it has content, else own card
    if (s.type === 'image') {
      if (current.length > 0) {
        current.push(s);
        flush();
      } else {
        cards.push([s]);
      }
      continue;
    }

    // Tip, key_point, warning, example: own card if current has 2+ items, else group
    if (['tip', 'key_point', 'warning', 'example'].includes(s.type)) {
      if (current.length >= 2) {
        flush();
        cards.push([s]);
      } else {
        current.push(s);
        flush();
      }
      continue;
    }

    // text + list: group together, but cap at 3 items per card
    current.push(s);
    if (current.length >= 3) {
      flush();
    }
  }

  flush();

  // ---- Pass 2: Merge "too thin" cards with neighbors ----
  // A thin card merges forward into the next card. If it's the last card, merge backward.
  if (cards.length <= 1) return cards;

  const merged: ContentSection[][] = [];
  let i = 0;
  while (i < cards.length) {
    const card = cards[i];

    if (isCardTooThin(card)) {
      // Try merging forward
      if (i + 1 < cards.length) {
        // Don't merge into a self-sufficient card — merge backward if possible, else prepend
        const nextCard = cards[i + 1];
        if (nextCard.length === 1 && SELF_SUFFICIENT.has(nextCard[0].type)) {
          // Can't merge forward into stat_callout etc. Try merging backward.
          if (merged.length > 0) {
            merged[merged.length - 1].push(...card);
          } else {
            // No previous card either; keep it (edge case)
            merged.push(card);
          }
        } else {
          // Merge forward: prepend thin card's sections to the next card
          cards[i + 1] = [...card, ...nextCard];
        }
      } else {
        // Last card — merge backward
        if (merged.length > 0) {
          merged[merged.length - 1].push(...card);
        } else {
          merged.push(card);
        }
      }
    } else {
      merged.push(card);
    }
    i++;
  }

  return merged;
}

// ─── Mini Content Renderers ──────────────────────────────────────────
// Compact versions optimized for card view (less padding, tighter spacing)

function CardContentBlock({ section }: { section: ContentSection }) {
  switch (section.type) {
    case 'intro':
      return <p className="text-base sm:text-lg text-gray-700 leading-relaxed">{section.content}</p>;
    case 'heading':
      return <h2 className="text-lg sm:text-xl font-bold text-gray-900 break-words">{section.content}</h2>;
    case 'text':
      return <p className="text-sm sm:text-base text-gray-700 leading-relaxed break-words">{section.content}</p>;
    case 'tip':
      return (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3 sm:p-4">
          <div className="flex items-start gap-2">
            <Lightbulb className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              {section.title && <p className="text-sm font-semibold text-green-800 mb-1">{section.title}</p>}
              <p className="text-sm text-green-800">{section.content}</p>
            </div>
          </div>
        </div>
      );
    case 'example':
      return (
        <div className="bg-violet-50 border border-violet-200 rounded-xl p-3 sm:p-4">
          <div className="flex items-start gap-2">
            <BookOpen className="w-4 h-4 text-[#23864f] mt-0.5 flex-shrink-0" />
            <div>
              {section.title && <p className="text-sm font-semibold text-[#23864f] mb-1">{section.title}</p>}
              <p className="text-sm text-gray-700">{section.content}</p>
            </div>
          </div>
        </div>
      );
    case 'warning':
      return (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 sm:p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              {section.title && <p className="text-sm font-semibold text-amber-800 mb-1">{section.title}</p>}
              <p className="text-sm text-amber-800">{section.content}</p>
            </div>
          </div>
        </div>
      );
    case 'list':
      return (
        <div>
          {section.title && <p className="font-semibold text-gray-900 mb-2 text-sm">{section.title}</p>}
          {section.content && <p className="text-sm text-gray-700 mb-2">{section.content}</p>}
          {section.items && (
            <ul className="space-y-1.5 pl-1">
              {section.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-gray-700">
                  <span className="text-[#23864f] mt-1.5 flex-shrink-0">•</span>
                  <span className="text-sm">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    case 'key_point':
      return (
        <div className="bg-[#23864f]/5 border-l-4 border-[#23864f] rounded-r-xl p-3 sm:p-4">
          {section.title && <p className="font-semibold text-[#23864f] mb-1 text-sm">{section.title}</p>}
          <p className="text-sm text-gray-700">{section.content}</p>
        </div>
      );
    case 'stat_callout':
      return (
        <div className="bg-gradient-to-r from-[#23864f] to-[#1c6d41] rounded-xl p-4 sm:p-5 text-white">
          <div className="flex items-center gap-3 sm:gap-4">
            <BarChart2 className="w-7 h-7 text-white/60 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="text-3xl sm:text-4xl font-extrabold block break-words">{section.stat}</span>
              <span className="text-white/80 text-sm break-words">{section.content}</span>
              {section.source && <span className="text-white/40 text-[11px] block mt-1 break-words">Source: {section.source}</span>}
            </div>
          </div>
        </div>
      );
    case 'scenario':
      return (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <div className="flex items-start gap-3 mb-3 flex-wrap sm:flex-nowrap">
            <div className="w-10 h-10 rounded-full bg-[#23864f]/10 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-[#23864f]" />
            </div>
            <div className="min-w-0">
              {section.person && <p className="font-semibold text-gray-900 text-sm break-words">{section.person}</p>}
              {section.role && <p className="text-xs text-gray-400 break-words">{section.role}</p>}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 bg-gray-100 px-2 py-0.5 rounded flex-shrink-0 sm:ml-auto">Case Study</span>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed break-words">{section.content}</p>
        </div>
      );
    case 'choose_approach':
      return <ChooseApproachCard section={section} />;
    case 'knowledge_check':
      return <KnowledgeCheckCard section={section} />;
    case 'takeaways':
      return <TakeawaysCard section={section} />;
    case 'steps':
      return (
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          {section.title && <p className="font-semibold text-gray-900 mb-3 text-sm break-words">{section.title}</p>}
          <div className="space-y-2.5">
            {section.stepItems?.map((s, i) => (
              <div key={i} className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-[#23864f] text-white flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">{i + 1}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 break-words">{s.step}</p>
                  <p className="text-xs text-gray-500 leading-relaxed break-words">{s.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case 'image':
      return (
        <figure>
          <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-100">
            <Image src={section.src || ''} alt={section.alt || 'Lesson illustration'} fill className="object-cover" />
          </div>
          {section.caption && <figcaption className="text-xs text-gray-400 text-center mt-1.5 italic">{section.caption}</figcaption>}
        </figure>
      );
    case 'reference':
      return (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 sm:p-4 overflow-hidden">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">References</span>
          </div>
          <ol className="space-y-1">
            {section.references?.map((ref, i) => (
              <li key={i} className="text-xs text-gray-500 leading-relaxed flex gap-2">
                <span className="text-gray-400 font-mono flex-shrink-0">[{i + 1}]</span>
                <span className="break-all">{ref}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    default:
      return <p className="text-sm text-gray-700">{section.content}</p>;
  }
}

function KnowledgeCheckCard({ section }: { section: ContentSection }) {
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <div className="bg-violet-50/60 border border-violet-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <ClipboardCheck className="w-4 h-4 text-violet-600" />
        <span className="text-sm font-semibold text-violet-800">Quick Check</span>
        <span className="text-[10px] text-violet-400 ml-auto">Not graded</span>
      </div>
      <p className="text-sm text-gray-700 mb-3 font-medium">{section.question}</p>
      <div className="space-y-2">
        {section.checkOptions?.map((opt, i) => (
          <button
            key={i}
            onClick={() => setSelected(i)}
            className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg border transition-all text-sm touch-manipulation ${
              selected === i
                ? opt.correct
                  ? 'border-green-400 bg-green-50'
                  : 'border-red-400 bg-red-50'
                : 'border-gray-200 hover:border-violet-300 bg-white'
            }`}
          >
            <span className="font-medium text-gray-800">{opt.text}</span>
            {selected === i && (
              <div className={`mt-1.5 text-xs leading-relaxed ${opt.correct ? 'text-green-700' : 'text-red-700'}`}>
                {opt.correct ? <span className="font-bold">✓ Correct — </span> : <span className="font-bold">✗ Not quite — </span>}
                {opt.explanation}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function TakeawaysCard({ section }: { section: ContentSection }) {
  return (
    <div className="bg-[#23864f]/[0.04] border border-[#23864f]/15 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <ClipboardCheck className="w-4 h-4 text-[#23864f]" />
        <span className="text-sm font-semibold text-[#23864f]">Key Takeaways</span>
      </div>
      <div className="space-y-2">
        {section.takeawayItems?.map((item, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#23864f] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
            <span className="text-sm text-gray-700">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChooseApproachCard({ section }: { section: ContentSection }) {
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <div className="bg-violet-50/50 border border-violet-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <MessageCircle className="w-4 h-4 text-violet-600" />
        <span className="text-sm font-semibold text-violet-800">What Would You Do?</span>
      </div>
      <p className="text-sm text-gray-700 mb-3">{section.scenario || section.content}</p>
      <div className="space-y-2">
        {section.options?.map((opt, i) => (
          <button
            key={i}
            onClick={() => setSelected(i)}
            className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg border transition-all text-sm touch-manipulation ${
              selected === i
                ? opt.recommended
                  ? 'border-green-400 bg-green-50'
                  : 'border-amber-400 bg-amber-50'
                : 'border-gray-200 hover:border-violet-300 bg-white'
            }`}
          >
            <span className="font-medium text-gray-800">{opt.label}</span>
            {selected === i && (
              <div className={`mt-1.5 text-xs leading-relaxed ${opt.recommended ? 'text-green-700' : 'text-amber-700'}`}>
                {opt.recommended && <span className="font-bold">✓ Recommended — </span>}
                {opt.feedback}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main Card Lesson View ───────────────────────────────────────────

const SWIPE_THRESHOLD = 50;
const SWIPE_VELOCITY = 0.3;

export default function CardLessonView({
  content,
  onRequestQuiz,
  lessonCompleted,
  toolSpotlight,
  toolName,
  keyTakeaway,
  onToolClick,
}: CardLessonViewProps) {
  const cards = groupIntoCards(content);

  // Add a "key takeaway" card at the end if present
  const totalContentCards = cards.length + (keyTakeaway ? 1 : 0) + (toolSpotlight ? 1 : 0);

  const [currentCard, setCurrentCard] = useState(0);
  const [direction, setDirection] = useState(0); // -1 = prev, 1 = next
  const containerRef = useRef<HTMLDivElement>(null);

  const totalCards = totalContentCards;

  const goNext = useCallback(() => {
    if (currentCard < totalCards - 1) {
      setDirection(1);
      setCurrentCard(c => c + 1);
    }
  }, [currentCard, totalCards, setDirection, setCurrentCard]);

  const goPrev = useCallback(() => {
    if (currentCard > 0) {
      setDirection(-1);
      setCurrentCard(c => c - 1);
    }
  }, [currentCard, setDirection, setCurrentCard]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goNext(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goPrev(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [goNext, goPrev]);

  // Swipe handler
  const handleDragEnd = (_: any, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x < -SWIPE_THRESHOLD || velocity.x < -SWIPE_VELOCITY) {
      goNext();
    } else if (offset.x > SWIPE_THRESHOLD || velocity.x > SWIPE_VELOCITY) {
      goPrev();
    }
  };

  // Determine what to render for current card index
  const renderCardContent = () => {
    // Content cards
    if (currentCard < cards.length) {
      return (
        <div className="space-y-4">
          {cards[currentCard].map((section, i) => (
            <CardContentBlock key={i} section={section} />
          ))}
        </div>
      );
    }

    // Tool spotlight card
    const toolIdx = cards.length;
    if (toolSpotlight && currentCard === toolIdx) {
      return (
        <div className="bg-gradient-to-br from-[#23864f]/5 to-violet-50 border-2 border-[#23864f]/20 rounded-xl p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-1">
            <Rocket className="w-5 h-5 text-[#23864f]" />
            <span className="text-base font-bold text-[#23864f]">Try It Now</span>
          </div>
          <p className="text-xs text-[#23864f]/60 mb-3">Interactive doing beats passive watching 3:1 on retention</p>
          <p className="text-sm text-gray-700 mb-4">Ready to apply what you just learned? Open <strong>{toolName || 'the tool'}</strong> and put it into practice — your first action takes under 2 minutes.</p>
          <button
            onClick={() => {
              trackEvent('lesson_to_tool', toolName || 'unknown', { from: 'tool_spotlight_card' });
              onToolClick?.();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#23864f] text-white rounded-xl text-sm font-semibold hover:bg-[#23864f]/90 transition-colors shadow-sm"
          >
            <Zap className="w-4 h-4" /> Try {toolName || 'It'} Now <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <p className="text-[10px] text-center text-muted-foreground mt-2">You can come back to finish the quiz anytime</p>
        </div>
      );
    }

    // Key takeaway card (last content card before quiz CTA)
    const takeawayIdx = toolSpotlight ? cards.length + 1 : cards.length;
    if (keyTakeaway && currentCard === takeawayIdx) {
      return (
        <div className="space-y-4">
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              <span className="text-base font-semibold text-gray-900">Key Takeaway</span>
            </div>
            <p className="text-sm sm:text-base text-gray-700 leading-relaxed">{keyTakeaway}</p>
          </div>
          <button
            onClick={onRequestQuiz}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#23864f] text-white rounded-xl text-sm font-medium hover:bg-[#23864f]/90 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            {lessonCompleted ? 'Retake Quiz' : 'Take the Quiz'}
            <Zap className="w-3 h-3 opacity-70" />
          </button>
        </div>
      );
    }

    return null;
  };

  const isLastCard = currentCard === totalCards - 1;
  const isFirstCard = currentCard === 0;
  const progressPct = totalCards > 1 ? ((currentCard + 1) / totalCards) * 100 : 100;

  // Card animation variants
  const variants = {
    enter: (dir: number) => ({
      x: dir >= 0 ? 80 : -80,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: dir >= 0 ? -80 : 80,
      opacity: 0,
    }),
  };

  return (
    <div className="flex flex-col" ref={containerRef}>
      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-gray-400 font-medium">{currentCard + 1} of {totalCards}</span>
          <span className="text-xs text-gray-400">{Math.round(progressPct)}%</span>
        </div>
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#23864f] rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Card area — swipeable on mobile */}
      <div className="relative overflow-hidden">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={currentCard}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={handleDragEnd}
            className="w-full touch-pan-y"
          >
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              {/* Card image — shown if any section in this card has a cardImage */}
              {currentCard < cards.length && cards[currentCard].find(s => s.cardImage) && (
                <div className="relative w-full aspect-[21/9] bg-gray-50">
                  <Image
                    src={cards[currentCard].find(s => s.cardImage)!.cardImage!}
                    alt={cards[currentCard].find(s => s.cardImage)!.cardImageAlt || 'Lesson illustration'}
                    fill
                    className="object-cover"
                  />
                </div>
              )}
              <div className="p-5 sm:p-6">
                {renderCardContent()}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center justify-between mt-4 gap-3">
        <button
          onClick={goPrev}
          disabled={isFirstCard}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed bg-gray-100 hover:bg-gray-200 text-gray-700"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        {/* Dot indicators — show on mobile, hide if too many */}
        <div className="hidden sm:flex items-center gap-1 flex-wrap justify-center max-w-[200px]">
          {totalCards <= 20 && Array.from({ length: totalCards }).map((_, i) => (
            <button
              key={i}
              onClick={() => { setDirection(i > currentCard ? 1 : -1); setCurrentCard(i); }}
              className={`w-2 h-2 rounded-full transition-all ${
                i === currentCard ? 'bg-[#23864f] w-3' : i < currentCard ? 'bg-[#23864f]/40' : 'bg-gray-200'
              }`}
              aria-label={`Go to card ${i + 1}`}
            />
          ))}
        </div>

        {isLastCard && !keyTakeaway ? (
          <button
            onClick={onRequestQuiz}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation bg-[#23864f] hover:bg-[#23864f]/90 text-white"
          >
            <BookOpen className="w-4 h-4" /> Take Quiz
          </button>
        ) : (
          <button
            onClick={goNext}
            disabled={isLastCard}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed bg-[#23864f] hover:bg-[#23864f]/90 text-white"
          >
            Next <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
