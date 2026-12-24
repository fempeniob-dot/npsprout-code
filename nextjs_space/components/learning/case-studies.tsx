'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, ChevronDown, ChevronUp, Target, BarChart3, CheckCircle2, AlertTriangle, Lightbulb } from 'lucide-react';
import { CASE_STUDIES, type CaseStudy } from '@/lib/case-studies-data';

interface CaseStudiesProps {
  courseSlug: string;
}

export default function CaseStudies({ courseSlug }: CaseStudiesProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const studies = CASE_STUDIES.filter(cs => cs.courseSlug === courseSlug);

  if (studies.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
          <Target className="w-4 h-4 text-amber-600" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-gray-900">See It In Action</h3>
          <p className="text-xs text-gray-500">Real PMHNPs who applied these strategies</p>
        </div>
      </div>

      <div className="space-y-3">
        {studies.map((study) => {
          const isExpanded = expandedId === study.id;
          return (
            <div
              key={study.id}
              className={`bg-white border rounded-xl overflow-hidden transition-all ${
                isExpanded ? 'shadow-lg border-amber-200' : 'border-gray-200 hover:border-amber-200 hover:shadow-sm'
              }`}
            >
              <button
                onClick={() => setExpandedId(isExpanded ? null : study.id)}
                className="w-full text-left p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0 text-white font-bold text-sm">
                    {study.title.split(' ').slice(0, 2).map((w: string) => w[0]).join('')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-gray-900 text-sm">{study.title}</h4>
                      <span className="text-[10px] px-2 py-0.5 bg-gray-100 rounded-full text-gray-500">{study.practiceType}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{study.subtitle}</p>
                    {/* Key metric preview */}
                    {study.results.length > 0 && (
                      <div className="flex items-center gap-2 mt-2">
                        <TrendingUp className="w-3.5 h-3.5 text-green-500" />
                        <span className="text-xs text-green-700 font-semibold">
                          {study.results[0].metric}: {study.results[0].before} → {study.results[0].after}
                        </span>
                      </div>
                    )}
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-gray-400 mt-1" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-400 mt-1" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-4">
                      {/* Timeline */}
                      <div>
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">What They Did</p>
                        <div className="space-y-2">
                          {study.timeline.map((item, idx) => (
                            <div key={idx} className="flex items-start gap-3">
                              <div className="flex flex-col items-center">
                                <div className="w-6 h-6 rounded-full bg-[#23864f] flex items-center justify-center text-white text-[10px] font-bold">
                                  {idx + 1}
                                </div>
                                {idx < study.timeline.length - 1 && (
                                  <div className="w-0.5 h-full bg-gray-200 mt-1" />
                                )}
                              </div>
                              <div className="pb-3">
                                <p className="text-xs font-semibold text-[#23864f]">{item.label}</p>
                                <p className="text-sm text-gray-700">{item.detail}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Results */}
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <p className="text-xs font-semibold text-green-800 uppercase tracking-wider mb-2">Results</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {study.results.map((result, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                              <span className="text-sm text-green-800">{result.metric}: {result.before} → {result.after}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Key Lessons */}
                      {study.keyLessons.length > 0 && (
                        <div className="bg-violet-50 border border-violet-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-2">
                            <Lightbulb className="w-4 h-4 text-violet-600" />
                            <p className="text-xs font-semibold text-violet-800 uppercase tracking-wider">Key Lessons</p>
                          </div>
                          <ul className="space-y-1">
                            {study.keyLessons.map((lesson, idx) => (
                              <li key={idx} className="text-sm text-violet-700 flex items-start gap-2">
                                <span className="text-violet-400">•</span>
                                {lesson}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Pitfalls */}
                      {study.pitfalls.length > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600" />
                            <p className="text-xs font-semibold text-amber-800 uppercase tracking-wider">Watch Out For</p>
                          </div>
                          <ul className="space-y-1">
                            {study.pitfalls.map((pitfall, idx) => (
                              <li key={idx} className="text-sm text-amber-700 flex items-start gap-2">
                                <span className="text-amber-400">•</span>
                                {pitfall}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Quote */}
                      {study.quotation && (
                        <div className="bg-gray-50 rounded-lg p-3 italic text-sm text-gray-700">
                          &quot;{study.quotation}&quot;
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
