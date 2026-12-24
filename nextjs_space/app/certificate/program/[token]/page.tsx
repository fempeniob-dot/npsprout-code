'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Award, ArrowRight, BookOpen, Clock, CheckCircle2, GraduationCap, Copy, Check, Shield, Star, Layers } from 'lucide-react';

interface ProgramCertData {
  certificateNumber: string;
  holderName: string;
  programName: string;
  certificateTitle: string;
  badgeTier: string;
  coursesCompleted: number;
  coursesRequired: number;
  totalMinutes: number;
  issuedAt: string;
  expiresAt: string | null;
  renewedAt: string | null;
  programDescription: string;
  valueProposition: string;
  courseNames: string[];
  shareableStatement: string;
}

const TIER_DISPLAY: Record<string, { label: string; emoji: string; color: string; bg: string; border: string; gradient: string }> = {
  foundation: { label: 'Foundation', emoji: '\uD83C\uDF31', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', gradient: 'from-emerald-600 to-emerald-700' },
  specialist: { label: 'Specialist', emoji: '\u26A1', color: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200', gradient: 'from-violet-600 to-violet-700' },
  mastery: { label: 'Mastery', emoji: '\uD83D\uDC51', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', gradient: 'from-amber-600 to-amber-700' },
};

const SLUG_NAMES: Record<string, string> = {
  'referral-relationships': 'Referral Relationships',
  'getting-reviews': 'Getting Reviews',
  'psychology-today': 'Psychology Today Optimization',
  'community-groups': 'Community Groups',
  'building-your-brand': 'Building Your Brand',
  'practice-website': 'Practice Website',
  'analytics-for-clinicians': 'Analytics for Clinicians',
  'telehealth-marketing': 'Telehealth Marketing',
  'insurance-credentialing': 'Insurance Credentialing',
  'patient-experience': 'Patient Experience',
};

export default function PublicProgramCertificatePage() {
  const params = useParams();
  const token = params.token as string;
  const [cert, setCert] = useState<ProgramCertData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/program-certificate/${token}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then(setCert)
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  const certUrl = typeof window !== 'undefined' ? `${window.location.origin}/certificate/program/${token}` : '';

  const handleShare = (platform: 'facebook' | 'linkedin' | 'twitter' | 'clipboard') => {
    if (!cert) return;
    const fbText = cert.shareableStatement || `Just earned my ${cert.certificateTitle} from NP Marketing Academy \uD83C\uDF93 ${cert.coursesCompleted} courses completed — free marketing education built for PMHNPs in private practice.`;
    const liText = `I'm pleased to share that I've earned the ${cert.certificateTitle} credential from NP Marketing Academy. This ${cert.programName} program covers ${cert.coursesCompleted} courses of essential marketing strategies for psychiatric nurse practitioners.`;
    const twText = `Earned my ${cert.certificateTitle} from NP Marketing Academy \uD83C\uDF93 ${cert.coursesCompleted} courses, ${cert.totalMinutes} min of free PMHNP marketing education. #PMHNP #PracticeGrowth`;

    switch (platform) {
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(certUrl)}&quote=${encodeURIComponent(fbText)}`, '_blank', 'width=600,height=400');
        break;
      case 'linkedin':
        window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`, '_blank', 'width=600,height=400');
        break;
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(twText)}&url=${encodeURIComponent(certUrl)}`, '_blank', 'width=600,height=400');
        break;
      case 'clipboard':
        navigator.clipboard.writeText(certUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        break;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-12 h-12 bg-gray-200 rounded-full mx-auto mb-4" />
          <div className="h-4 w-48 bg-gray-200 rounded mx-auto" />
        </div>
      </div>
    );
  }

  if (notFound || !cert) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Award className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">Program Certificate Not Found</h1>
          <p className="text-gray-500 mb-4">This certificate link may be invalid or expired.</p>
          <Link href="/" className="text-[#23864f] hover:underline text-sm">Visit NP Sprout</Link>
        </div>
      </div>
    );
  }

  const tier = TIER_DISPLAY[cert.badgeTier] || TIER_DISPLAY.foundation;
  const dateStr = new Date(cert.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const TierIcon = cert.badgeTier === 'mastery' ? Star : cert.badgeTier === 'specialist' ? Shield : Layers;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* OG Meta handled by metadata in a server component if needed */}
      <div className="max-w-2xl mx-auto px-4 py-8 sm:py-12">
        {/* Program Certificate Card */}
        <div className="bg-white border-2 rounded-2xl overflow-hidden shadow-lg" style={{ borderColor: cert.badgeTier === 'foundation' ? '#059669' : cert.badgeTier === 'specialist' ? '#2563eb' : '#d97706' }}>
          <div className={`bg-gradient-to-r ${tier.gradient} px-6 py-5 text-center`}>
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold mb-2`}>
              <TierIcon className="w-3.5 h-3.5" />
              {tier.label} Program
            </div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <GraduationCap className="w-5 h-5 text-white/80" />
              <span className="text-xs font-medium text-white/80 tracking-widest uppercase">NP Marketing Academy</span>
            </div>
            <h1 className="text-xl font-bold text-white">Program Certificate</h1>
          </div>

          <div className="px-6 py-8 text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: cert.badgeTier === 'foundation' ? '#d1fae5' : cert.badgeTier === 'specialist' ? '#dbeafe' : '#fef3c7' }}>
              <Award className="w-8 h-8" style={{ color: cert.badgeTier === 'foundation' ? '#059669' : cert.badgeTier === 'specialist' ? '#2563eb' : '#d97706' }} />
            </div>

            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Presented To</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">{cert.holderName}</h2>

            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">For Earning the Credential</p>
            <h3 className="text-lg font-semibold mb-2" style={{ color: cert.badgeTier === 'foundation' ? '#059669' : cert.badgeTier === 'specialist' ? '#2563eb' : '#d97706' }}>{cert.certificateTitle}</h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto mb-4">{cert.programDescription}</p>

            {/* Courses completed */}
            <div className="mb-6">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-2">Courses Completed ({cert.coursesCompleted})</p>
              <div className="flex flex-wrap justify-center gap-2">
                {cert.courseNames.map(slug => (
                  <span key={slug} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${tier.bg} ${tier.color} ${tier.border} border`}>
                    <CheckCircle2 className="w-3 h-3" />
                    {SLUG_NAMES[slug] || slug}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-6 text-sm text-gray-500 mb-6">
              <div className="flex items-center gap-1"><BookOpen className="w-4 h-4" /> {cert.coursesCompleted} courses</div>
              <div className="flex items-center gap-1"><Clock className="w-4 h-4" /> {cert.totalMinutes} min</div>
              <div className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-500" /> Verified</div>
            </div>

            <div className="border-t border-gray-200 pt-4 flex items-center justify-between text-xs text-gray-400">
              <span>Certificate #{cert.certificateNumber}</span>
              <span>{dateStr}</span>
            </div>
          </div>
        </div>

        {/* Share Section */}
        <div className="mt-6 bg-white border border-gray-200 rounded-xl p-6">
          <div className="text-center mb-4">
            <h3 className="font-semibold text-gray-900 mb-1">Share Your Achievement</h3>
            <p className="text-sm text-gray-500">This program credential carries more weight than individual course certificates</p>
          </div>

          <div className="flex flex-col gap-3">
            {/* Facebook - Primary */}
            <button
              onClick={() => handleShare('facebook')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#1877F2] text-white rounded-lg text-sm font-medium hover:bg-[#166FE5] transition-colors min-h-[48px] touch-manipulation"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              Share on Facebook
            </button>

            <div className="flex gap-3">
              {/* LinkedIn */}
              <button
                onClick={() => handleShare('linkedin')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#0A66C2] text-white rounded-lg text-sm font-medium hover:bg-[#004182] transition-colors min-h-[48px] touch-manipulation"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                LinkedIn
              </button>

              {/* X/Twitter */}
              <button
                onClick={() => handleShare('twitter')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors min-h-[48px] touch-manipulation"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                X / Twitter
              </button>

              {/* Copy */}
              <button
                onClick={() => handleShare('clipboard')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors min-h-[48px] touch-manipulation"
              >
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>

          <div className="mt-4 bg-violet-50 border border-violet-100 rounded-lg p-3">
            <p className="text-xs text-violet-800">
              <strong>Tip:</strong> Share in your PMHNP Facebook Groups! Program credentials get significantly more engagement than individual course certificates.
            </p>
          </div>

          {/* LinkedIn "Add to Profile" helper */}
          <div className="mt-3 bg-gray-50 border border-gray-100 rounded-lg p-3">
            <p className="text-xs text-gray-700 mb-1"><strong>Add to your LinkedIn profile:</strong></p>
            <p className="text-xs text-gray-500">Go to LinkedIn Profile \u2192 Licenses & Certifications \u2192 Add certification</p>
            <div className="mt-1.5 text-xs text-gray-600 space-y-0.5">
              <p>\u2022 Name: <span className="font-medium">{cert.certificateTitle}</span></p>
              <p>\u2022 Organization: <span className="font-medium">NP Marketing Academy</span></p>
              <p>\u2022 Credential URL: <span className="font-medium text-violet-600 break-all">{certUrl}</span></p>
              <p>\u2022 Credential ID: <span className="font-medium">{cert.certificateNumber}</span></p>
            </div>
          </div>
        </div>

        {/* CTA for non-holders */}
        <div className="mt-6 bg-white border border-gray-200 rounded-xl p-6 text-center">
          <h3 className="font-semibold text-gray-900 mb-2">Want to earn your own program certificate?</h3>
          <p className="text-sm text-gray-500 mb-4">
            Our certificate programs are <strong>100% free</strong> and designed specifically for psychiatric nurse practitioners building private practices.
          </p>
          <Link
            href="/academy"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#23864f] text-white rounded-lg text-sm font-semibold hover:bg-[#23864f]/90 transition-colors min-h-[48px] touch-manipulation"
          >
            Explore the Academy <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-8 text-center">
          <Link href="/" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Powered by NP Sprout</Link>
        </div>
      </div>
    </div>
  );
}
