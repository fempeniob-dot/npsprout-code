'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';
import { useSession } from 'next-auth/react';
import { motion } from 'framer-motion';
import { TOOL_MARKETING, type ToolMarketingData } from '@/lib/tool-marketing-data';
import {
  ArrowRight, Sparkles, GraduationCap, Zap, BookOpen, ChevronRight,
  Search, X
} from 'lucide-react';

const categories = [
  { label: 'All Tools', filter: 'all' },
  { label: 'Referral & Network', filter: 'network' },
  { label: 'Online Presence', filter: 'presence' },
  { label: 'Growth & Tracking', filter: 'growth' },
] as const;

const toolCategories: Record<string, string> = {
  'referral-builder': 'network',
  'review-booster': 'presence',
  'pt-optimizer': 'presence',
  'community-groups': 'network',
  'bio-generator': 'presence',
  'website-builder': 'presence',
  'analytics': 'growth',
  'daily-moves': 'growth',
};

export function ToolsDirectoryClient() {
  const { data: session } = useSession() || {};
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = TOOL_MARKETING.filter(tool => {
    const matchesCategory = activeFilter === 'all' || toolCategories[tool.slug] === activeFilter;
    const matchesSearch = !searchQuery ||
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#fafbfc]">
      {/* ── Nav ── */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex min-h-11 items-center">
            <BrandLogo animated className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/academy" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors hidden sm:block">
              Growth Academy
            </Link>
            {session ? (
              <Link href="/dashboard" className="text-sm bg-[#23864f] text-white px-4 py-1.5 rounded-lg font-medium hover:bg-[#1c6d41] transition-colors">
                Dashboard
              </Link>
            ) : (
              <Link href="/academy" className="text-sm bg-[#23864f] text-white px-4 py-1.5 rounded-lg font-medium hover:bg-[#1c6d41] transition-colors">
                Get Started Free
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#23864f] via-[#1c6d41] to-[#23864f]" />
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-72 h-72 bg-white/20 rounded-full blur-3xl" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-violet-300/20 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 bg-white/10 text-white/80 text-xs font-medium px-3 py-1.5 rounded-full mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              8 Tools · Built for PMHNPs · Free with Growth Academy
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-4 tracking-tight">
              Your Marketing Toolkit
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto leading-relaxed">
              Each tool pairs with a Growth Academy course. Learn the strategy, then use the tool to execute it — no marketing degree required.
            </p>
          </motion.div>

          {/* Quick stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex flex-wrap justify-center gap-6 sm:gap-10 mt-10"
          >
            {[
              { value: '8', label: 'Companion Tools' },
              { value: '7', label: 'Paired Courses' },
              { value: '100%', label: 'Free Forever' },
            ].map(s => (
              <div key={s.label} className="text-center">
                <div className="text-2xl sm:text-3xl font-black text-white">{s.value}</div>
                <div className="text-xs sm:text-sm text-white/50 mt-0.5">{s.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Filter + Search ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-6 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="bg-white rounded-2xl shadow-lg shadow-gray-200/50 border border-gray-100 p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-4"
        >
          <div className="flex flex-wrap gap-2 flex-1">
            {categories.map(c => (
              <button
                key={c.filter}
                onClick={() => setActiveFilter(c.filter)}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  activeFilter === c.filter
                    ? 'bg-[#23864f] text-white shadow-md shadow-[#23864f]/15'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search tools..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#23864f]/20 focus:border-[#23864f]/30"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                <X className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>
        </motion.div>
      </section>

      {/* ── Tools Grid ── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {filteredTools.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-400 text-lg">No tools match your search.</p>
            <button onClick={() => { setSearchQuery(''); setActiveFilter('all'); }} className="mt-3 text-sm text-[#23864f] hover:underline">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredTools.map((tool, i) => (
              <ToolCard key={tool.slug} tool={tool} index={i} isLoggedIn={!!session} />
            ))}
          </div>
        )}
      </section>

      {/* ── How It Works ── */}
      <section className="bg-white border-t border-gray-100 py-16 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25] mb-3">How It Works</h2>
          <p className="text-gray-400 mb-12 max-w-lg mx-auto">Every tool is earned through learning — so you always know the strategy behind the button.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {[
              { step: '1', icon: GraduationCap, title: 'Take a Course', desc: 'Pick any of the 7 free courses in Growth Academy. Each one takes 20–25 minutes.' },
              { step: '2', icon: BookOpen, title: 'Pass the Quiz', desc: 'A short quiz after each course confirms you learned the strategy.' },
              { step: '3', icon: Zap, title: 'Unlock the Tool', desc: 'The companion tool activates in your dashboard, ready to use.' },
            ].map(s => (
              <div key={s.step} className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-xl bg-[#23864f]/[0.07] flex items-center justify-center mb-4">
                  <s.icon className="w-5 h-5 text-[#23864f]" />
                </div>
                <h3 className="font-semibold text-[#181e25] mb-1">{s.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-[#23864f] py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3">
            {session ? 'Jump back into your toolkit' : 'Start unlocking your tools today'}
          </h2>
          <p className="text-white/60 mb-8 max-w-lg mx-auto">
            {session
              ? 'Continue where you left off in the Growth Academy or open a tool from your dashboard.'
              : 'Course 1 takes 25 minutes. By the end, you\'ll have a referral strategy and the tool to run it.'
            }
          </p>
          <Link
            href={session ? '/dashboard' : '/academy'}
            className="inline-flex items-center gap-2 bg-white text-[#23864f] hover:bg-gray-50 font-semibold px-7 py-3 rounded-xl shadow-lg transition-colors"
          >
            {session ? 'Go to Dashboard' : 'Start Free Course'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-[#181e25] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center">
            <BrandLogo variant="white" className="h-6 w-auto opacity-70" />
          </div>
          <div className="flex items-center gap-6 text-sm text-white/40">
            <Link href="/" className="hover:text-white/70 transition-colors">Home</Link>
            <Link href="/academy" className="hover:text-white/70 transition-colors">Academy</Link>
            <Link href="/tools" className="hover:text-white/70 transition-colors">Tools</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ── Tool Card Component ── */
function ToolCard({ tool, index, isLoggedIn }: { tool: ToolMarketingData; index: number; isLoggedIn: boolean }) {
  const IconComponent = tool.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
    >
      <Link href={`/tools/${tool.slug}`} className="block group">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:border-[#23864f]/20 transition-all duration-300 overflow-hidden h-full">
          {/* Gradient header */}
          <div className="p-5 sm:p-6" style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <IconComponent className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{tool.name}</h3>
                  <p className="text-sm text-white/70">{tool.tagline}</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-white/40 group-hover:text-white group-hover:translate-x-1 transition-all mt-1 shrink-0" />
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6">
            <p className="text-sm text-gray-600 leading-relaxed mb-4">{tool.description}</p>

            {/* Highlights preview */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              {tool.highlights.slice(0, 2).map((h, i) => (
                <div key={i} className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: tool.accentColor }} />
                  <span className="text-xs text-gray-500">{h.title}</span>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <GraduationCap className="w-3.5 h-3.5" />
                {tool.unlockMethod === 'milestone'
                  ? `Complete ${tool.milestoneCourses} courses to unlock`
                  : `Paired with ${tool.courseTitle}`
                }
              </div>
              <span className="text-xs font-medium text-[#23864f] group-hover:underline flex items-center gap-1">
                Preview <ChevronRight className="w-3 h-3" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
