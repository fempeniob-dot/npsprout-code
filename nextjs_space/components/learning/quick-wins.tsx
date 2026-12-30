'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, ChevronDown, ChevronRight, CheckCircle2, ExternalLink, Clock, Star, Trophy, Flame } from 'lucide-react';
import { QUICK_WINS, type QuickWin } from '@/lib/quick-wins-data';
import { useRouter } from 'next/navigation';
import { useAgentChat } from '@/hooks/use-agent-chat';

type CategoryId = 'start-here' | 'getting-traction' | 'advanced-growth';

const TIER_CONFIG: Record<CategoryId, { label: string; sublabel: string; gradient: string; bg: string; border: string; text: string; icon: typeof Star }> = {
  'start-here': {
    label: 'Start Here',
    sublabel: 'Your first wins',
    gradient: 'from-emerald-500 to-violet-400',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
    icon: Star,
  },
  'getting-traction': {
    label: 'Getting Traction',
    sublabel: 'Building momentum',
    gradient: 'from-violet-500 to-violet-400',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    text: 'text-violet-700',
    icon: Flame,
  },
  'advanced-growth': {
    label: 'Advanced Growth',
    sublabel: 'Level up',
    gradient: 'from-purple-500 to-pink-400',
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
    icon: Trophy,
  },
};

export default function QuickWins() {
  const router = useRouter();
  const chat = useAgentChat();
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('start-here');
  const [expandedWin, setExpandedWin] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<string, Set<number>>>({});

  const categories: CategoryId[] = ['start-here', 'getting-traction', 'advanced-growth'];
  const filteredWins = QUICK_WINS.filter(w => w.category === selectedCategory);

  const toggleStep = (winId: string, stepIdx: number) => {
    setCompletedSteps(prev => {
      const copy = { ...prev };
      const set = new Set(copy[winId] || []);
      if (set.has(stepIdx)) set.delete(stepIdx);
      else set.add(stepIdx);
      copy[winId] = set;
      return copy;
    });
  };

  const getWinProgress = (win: QuickWin) => {
    const done = completedSteps[win.id]?.size || 0;
    return Math.round((done / win.steps.length) * 100);
  };

  return (
    <div className="space-y-6">
      {/* Category Selector */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => {
          const config = TIER_CONFIG[cat];
          const TierIcon = config.icon;
          const isActive = selectedCategory === cat;
          const catWins = QUICK_WINS.filter(w => w.category === cat);
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                isActive
                  ? `bg-gradient-to-r ${config.gradient} text-white shadow-md`
                  : `${config.bg} ${config.text} hover:shadow-sm`
              }`}
            >
              <TierIcon className="w-4 h-4" />
              <span>{config.label}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20' : 'bg-white/80'}`}>
                {catWins.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Win Cards */}
      <div className="space-y-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedCategory}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            {filteredWins.map((win) => {
              const isExpanded = expandedWin === win.id;
              const progress = getWinProgress(win);
              const config = TIER_CONFIG[win.category];

              return (
                <div
                  key={win.id}
                  className={`bg-white border rounded-xl overflow-hidden transition-shadow ${
                    isExpanded ? 'shadow-lg border-gray-300' : 'border-gray-200 hover:shadow-md'
                  }`}
                >
                  {/* Header */}
                  <button
                    onClick={() => setExpandedWin(isExpanded ? null : win.id)}
                    className="w-full text-left p-4 flex items-start gap-3"
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${config.gradient} flex items-center justify-center flex-shrink-0`}>
                      <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />{win.estimatedMinutes} min
                        </span>
                        <span className="text-[11px] text-amber-500 font-semibold">+{win.xpPoints} XP</span>
                      </div>
                      <h3 className="font-semibold text-gray-900 text-sm">{win.title}</h3>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{win.description}</p>
                      {progress > 0 && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 h-1 bg-gray-100 rounded-full">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${config.gradient}`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-gray-400">{progress}%</span>
                        </div>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-400 mt-1" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400 mt-1" />
                    )}
                  </button>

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
                        <div className="px-4 pb-4 border-t border-gray-100 pt-3">
                          <div className="space-y-2">
                            {win.steps.map((s, idx) => {
                              const isDone = completedSteps[win.id]?.has(idx);
                              return (
                                <button
                                  key={idx}
                                  onClick={() => toggleStep(win.id, idx)}
                                  className={`w-full text-left flex items-start gap-3 p-2.5 rounded-lg transition-colors ${
                                    isDone ? 'bg-green-50' : 'hover:bg-gray-50'
                                  }`}
                                >
                                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 border-2 transition-colors ${
                                    isDone ? 'border-green-500 bg-green-500' : 'border-gray-300'
                                  }`}>
                                    {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                                  </div>
                                  <div className="flex-1">
                                    <p className={`text-sm ${isDone ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                                      {s.step}
                                    </p>
                                    {s.detail && (
                                      <p className="text-xs text-gray-400 mt-0.5">{s.detail}</p>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {win.toolLink && (chat || !win.toolLink.startsWith('/agents')) && (
                            <button
                              onClick={() => router.push(win.toolLink!)}
                              className="mt-3 inline-flex items-center gap-2 text-sm text-[#23864f] font-medium hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open {win.toolName || 'Tool'}
                            </button>
                          )}

                          {progress === 100 && (
                            <div className="mt-3 flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2.5">
                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                              <span className="text-sm text-green-700 font-medium">Quick Win complete! +{win.xpPoints} XP earned</span>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
