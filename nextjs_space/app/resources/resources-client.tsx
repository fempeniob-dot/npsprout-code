'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Download, FileText, CheckSquare, BookOpen, ArrowRight,
  Users, Star, Search, Users2, Palette, Globe, BarChart3,
  Lock, Mail, X, Sparkles, GraduationCap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { LEAD_MAGNETS, type LeadMagnet } from '@/lib/lead-magnet-data';
import Link from 'next/link';
import { toast } from 'sonner';

const ICON_MAP: Record<string, React.ElementType> = {
  Users, Star, Search, Users2, Palette, Globe, BarChart3,
};

const CATEGORY_LABELS: Record<string, string> = {
  templates: 'Templates',
  checklists: 'Checklists',
  frameworks: 'Frameworks',
  guides: 'Guides',
};

const CATEGORY_COLORS: Record<string, string> = {
  templates: 'bg-violet-100 text-violet-700',
  checklists: 'bg-purple-100 text-purple-700',
  frameworks: 'bg-amber-100 text-amber-700',
  guides: 'bg-emerald-100 text-emerald-700',
};

export function ResourcesClient() {
  const [selectedMagnet, setSelectedMagnet] = useState<LeadMagnet | null>(null);
  const [email, setEmail] = useState('');
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const filteredMagnets = filter === 'all'
    ? LEAD_MAGNETS
    : LEAD_MAGNETS.filter(m => m.category === filter);

  const handleUnlock = async (magnetId: string) => {
    if (!email || !email.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }
    setSubmitting(true);
    try {
      // Track lead capture
      await fetch('/api/leads/resource', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, resourceId: magnetId }),
      });
    } catch {
      // Non-blocking — still unlock
    }
    setUnlocked(prev => new Set(prev).add(magnetId));
    setSubmitting(false);
    toast.success('Resource unlocked! Scroll down to view the full content.');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <div className="bg-[#23864f] text-white">
        <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <GraduationCap className="w-6 h-6 text-white/70" />
            <span className="text-sm font-medium text-white/70 tracking-wider uppercase">NP Marketing Academy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold mb-4">Free Marketing Resources for PMHNPs</h1>
          <p className="text-lg text-white/80 max-w-2xl mx-auto">
            Scripts, templates, checklists, and frameworks extracted from our courses —
            designed specifically for psychiatric nurse practitioners in private practice.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="max-w-5xl mx-auto px-4 -mt-5">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 flex flex-wrap gap-2 justify-center">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === 'all' ? 'bg-[#23864f] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            All Resources ({LEAD_MAGNETS.length})
          </button>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const count = LEAD_MAGNETS.filter(m => m.category === key).length;
            return (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === key ? 'bg-[#23864f] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Resource Grid */}
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="grid gap-6 md:grid-cols-2">
          {filteredMagnets.map((magnet, i) => {
            const Icon = ICON_MAP[magnet.icon] || FileText;
            const isUnlocked = unlocked.has(magnet.id);

            return (
              <motion.div
                key={magnet.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="overflow-hidden h-full hover:shadow-md transition-shadow">
                  {/* Color bar */}
                  <div className="h-1.5" style={{ backgroundColor: magnet.color }} />
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4 mb-4">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${magnet.color}15` }}
                      >
                        <Icon className="w-6 h-6" style={{ color: magnet.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge className={`text-xs ${CATEGORY_COLORS[magnet.category]}`}>
                            {CATEGORY_LABELS[magnet.category]}
                          </Badge>
                          <span className="text-xs text-gray-400">{magnet.readTime} min read</span>
                        </div>
                        <h3 className="font-bold text-gray-900 leading-tight">{magnet.title}</h3>
                      </div>
                    </div>

                    <p className="text-sm text-gray-600 mb-4">{magnet.subtitle}</p>

                    {/* Benefits */}
                    <ul className="space-y-1.5 mb-5">
                      {magnet.benefits.map((b, j) => (
                        <li key={j} className="flex items-start gap-2 text-sm text-gray-600">
                          <CheckSquare className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                          {b}
                        </li>
                      ))}
                    </ul>

                    <Button
                      onClick={() => setSelectedMagnet(magnet)}
                      className="w-full text-white"
                      style={{ backgroundColor: magnet.color }}
                    >
                      {isUnlocked ? (
                        <><BookOpen className="w-4 h-4 mr-2" /> View Full Resource</>
                      ) : (
                        <><Download className="w-4 h-4 mr-2" /> Get Free Resource</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Academy CTA */}
        <div className="mt-12 text-center bg-white border border-gray-200 rounded-2xl p-8">
          <Sparkles className="w-8 h-8 text-[#23864f] mx-auto mb-3" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Want the complete system?</h3>
          <p className="text-gray-500 max-w-lg mx-auto mb-5">
            These resources are extracted from our free courses. Get the full curriculum with
            quizzes, certificates, and hands-on tools.
          </p>
          <Link href="/academy">
            <Button className="bg-[#23864f] hover:bg-[#23864f]/90 text-white">
              Explore All 10 Free Courses <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Resource Detail Modal */}
      <AnimatePresence>
        {selectedMagnet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto p-4 pt-8 sm:pt-16"
            onClick={() => setSelectedMagnet(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.97 }}
              className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mb-8"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div
                className="px-6 py-5 rounded-t-2xl flex items-center justify-between"
                style={{ backgroundColor: selectedMagnet.color }}
              >
                <div className="text-white">
                  <Badge className="bg-white/20 text-white border-0 text-xs mb-1">
                    {CATEGORY_LABELS[selectedMagnet.category]}
                  </Badge>
                  <h2 className="text-xl font-bold">{selectedMagnet.title}</h2>
                </div>
                <button
                  onClick={() => setSelectedMagnet(null)}
                  className="text-white/70 hover:text-white p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <p className="text-gray-600 mb-6">{selectedMagnet.description}</p>

                {/* Preview snippet (always visible) */}
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-gray-400" />
                    <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Preview</span>
                  </div>
                  <p className="text-sm text-gray-700 italic">{selectedMagnet.previewContent}</p>
                </div>

                {/* Email gate or full content */}
                {!unlocked.has(selectedMagnet.id) ? (
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
                    <Lock className="w-8 h-8 text-gray-300 mx-auto mb-3" />
                    <h4 className="font-semibold text-gray-900 mb-1">Enter your email to unlock</h4>
                    <p className="text-sm text-gray-500 mb-4">Free, instant access. No spam — just this resource.</p>
                    <div className="flex gap-2 max-w-sm mx-auto">
                      <Input
                        type="email"
                        placeholder="your@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleUnlock(selectedMagnet.id)}
                      />
                      <Button
                        onClick={() => handleUnlock(selectedMagnet.id)}
                        disabled={submitting}
                        className="text-white shrink-0"
                        style={{ backgroundColor: selectedMagnet.color }}
                      >
                        {submitting ? 'Unlocking...' : 'Unlock'}
                      </Button>
                    </div>
                    <p className="text-xs text-gray-400 mt-3">
                      <Mail className="w-3 h-3 inline mr-1" />
                      We respect your privacy. Unsubscribe anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {selectedMagnet.sections.map((section, idx) => (
                      <div key={idx}>
                        <h4 className="font-bold text-gray-900 mb-2">{section.heading}</h4>
                        <p className="text-sm text-gray-600 mb-3">{section.content}</p>
                        {section.items && (
                          <ul className="space-y-1.5 pl-1">
                            {section.items.map((item, j) => (
                              <li key={j} className="flex items-start gap-2 text-sm text-gray-700">
                                <CheckSquare className="w-4 h-4 shrink-0 mt-0.5" style={{ color: selectedMagnet.color }} />
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}

                    {/* Course CTA */}
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 text-center">
                      <p className="text-sm text-gray-600 mb-3">{selectedMagnet.courseCta}</p>
                      <Link href={`/academy/${selectedMagnet.courseSlug}`}>
                        <Button
                          className="text-white"
                          style={{ backgroundColor: selectedMagnet.color }}
                        >
                          Start the Free Course <ArrowRight className="w-4 h-4 ml-2" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
