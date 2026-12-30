'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';
import { TOOL_MARKETING } from '@/lib/tool-marketing-data';
import { COURSE_MARKETING } from '@/lib/course-marketing-data';
import {
  Zap, GraduationCap, Wrench, BookOpen, Globe, BarChart3,
  ArrowLeft, ExternalLink
} from 'lucide-react';

interface SiteMapSection {
  title: string;
  icon: React.ReactNode;
  description: string;
  links: { href: string; label: string; description?: string; isPublic?: boolean }[];
}

export function SiteMapClient() {
  const sections: SiteMapSection[] = [
    {
      title: 'Main Pages',
      icon: <Globe className="w-5 h-5" />,
      description: 'Top-level pages anyone can visit',
      links: [
        { href: '/', label: 'Home', description: 'Main landing page', isPublic: true },
        { href: '/academy', label: 'Growth Academy', description: 'Free marketing education for PMHNPs', isPublic: true },
        { href: '/tools', label: 'Marketing Tools', description: 'Browse all 8 companion tools', isPublic: true },
        { href: '/how-its-built', label: 'How It\'s Built', description: 'Behind the scenes of the platform', isPublic: true },
        { href: '/site-map', label: 'Site Map', description: 'This page — all links in one place', isPublic: true },
      ],
    },
    {
      title: 'Growth Academy — Courses',
      icon: <GraduationCap className="w-5 h-5" />,
      description: '7 free courses built for PMHNPs in private practice',
      links: COURSE_MARKETING.map(course => ({
        href: `/academy/${course.slug}`,
        label: course.title,
        description: `${course.lessonCount} lessons · ${course.duration}`,
        isPublic: true,
      })),
    },
    {
      title: 'Marketing Tools — Previews',
      icon: <Wrench className="w-5 h-5" />,
      description: '8 companion tools — each paired with a course',
      links: TOOL_MARKETING.map(tool => ({
        href: `/tools/${tool.slug}`,
        label: tool.name,
        description: tool.tagline,
        isPublic: true,
      })),
    },
    {
      title: 'Dashboard Tools (Login Required)',
      icon: <BarChart3 className="w-5 h-5" />,
      description: 'The actual tools — accessible after completing courses',
      links: [
        { href: '/dashboard', label: 'Dashboard & Daily Moves', description: 'Your personalized daily marketing routine' },
        { href: '/referrals', label: 'Referral Builder', description: 'CRM for clinical referral partnerships' },
        { href: '/reviews', label: 'Reviews', description: 'Coming soon' },
        { href: '/psych-today', label: 'PT Optimizer', description: 'Psychology Today profile builder' },
        { href: '/community-groups', label: 'Community Groups', description: 'Local group discovery tool' },
        { href: '/bio-generator', label: 'AI Bio Generator', description: 'Platform-specific bio writer' },
        { href: '/my-website', label: 'My Website', description: 'Make and change your practice website' },
        { href: '/analytics', label: 'Analytics Dashboard', description: 'Marketing performance tracker' },
        { href: '/templates', label: 'Template Library', description: 'Outreach and communication templates' },
        { href: '/market-intelligence', label: 'Market Intelligence', description: 'Local market analysis (Pro)' },
        { href: '/settings', label: 'Settings', description: 'Account and practice profile settings' },
      ],
    },
    {
      title: 'Learning Pages (Login Required)',
      icon: <BookOpen className="w-5 h-5" />,
      description: 'In-app course lessons and progress tracking',
      links: [
        { href: '/learning', label: 'My Learning Dashboard', description: 'Course progress and certificates' },
        ...COURSE_MARKETING.map(course => ({
          href: `/learning/${course.slug}`,
          label: `${course.title} — Lessons`,
          description: `In-app lesson view for ${course.title}`,
        })),
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#fafbfc]">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex min-h-11 items-center">
            <BrandLogo animated className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/academy" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors hidden sm:block">Academy</Link>
            <Link href="/tools" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors hidden sm:block">Tools</Link>
          </div>
        </div>
      </nav>

      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-8">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-[#23864f] transition-colors mb-6">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#181e25] mb-2">Site Map</h1>
        <p className="text-gray-500 max-w-xl">Every page on NP Sprout in one place. Click any link to visit it directly.</p>
      </div>

      {/* Sections */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 space-y-10">
        {sections.map(section => (
          <div key={section.title} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Section header */}
            <div className="px-6 py-4 bg-gray-50/80 border-b border-gray-100 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#23864f]/[0.07] flex items-center justify-center text-[#23864f]">
                {section.icon}
              </div>
              <div>
                <h2 className="font-semibold text-[#181e25]">{section.title}</h2>
                <p className="text-xs text-gray-400">{section.description}</p>
              </div>
            </div>
            {/* Links */}
            <div className="divide-y divide-gray-50">
              {section.links.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center justify-between px-6 py-3.5 hover:bg-[#23864f]/[0.02] transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#181e25] group-hover:text-[#23864f] transition-colors">
                        {link.label}
                      </span>
                      {link.isPublic && (
                        <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">Public</span>
                      )}
                    </div>
                    {link.description && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{link.description}</p>
                    )}
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#23864f] transition-colors shrink-0 ml-4" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <footer className="bg-[#181e25] py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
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
