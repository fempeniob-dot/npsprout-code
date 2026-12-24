'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Award, BookOpen, Clock, CheckCircle2, GraduationCap, ArrowRight, Share2, Copy, Check, ExternalLink } from 'lucide-react';
import { AccreditationBanner } from '@/components/accreditation-banner';

interface CertData {
  certificateNumber: string;
  holderName: string;
  courseTitle: string;
  certificateTitle: string;
  courseDescription: string;
  courseSlug: string;
  estimatedMinutes: number;
  lessonCount: number;
  completedAt: string;
  referralCount: number;
  referralCode?: string | null;
}

const COURSE_HOOKS: Record<string, string> = {
  'referral-relationships': '73% of referrals come from just 5 sources',
  'getting-reviews': 'Practices with 4.8+ stars get 2x more inquiries',
  'psychology-today': 'Master the 5 PT ranking factors that drive patient inquiries',
  'community-groups': 'Top practices are visible in 5+ local groups',
  'building-your-brand': 'A strong brand increases patient trust by 67%',
  'practice-website': 'SEO-optimized sites drive 3x more organic leads',
  'analytics-for-clinicians': 'Data-driven practices grow 2.5x faster',
};

export default function PublicCertificatePage() {
  const params = useParams();
  const token = params.token as string;
  const [cert, setCert] = useState<CertData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  useEffect(() => {
    fetch(`/api/certificate/${token}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then(setCert)
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  const certUrl = typeof window !== 'undefined' ? `${window.location.origin}/certificate/${token}` : '';

  const getShareText = (platform: 'facebook' | 'linkedin' | 'twitter') => {
    if (!cert) return '';
    switch (platform) {
      case 'facebook':
        return `Just completed "${cert.courseTitle}" through NP Marketing Academy \u2014 a free marketing course built specifically for PMHNPs \ud83c\udf93 If you're in private practice and want to level up your marketing, check it out \u2192`;
      case 'linkedin':
        return `I'm pleased to share that I've earned a certificate in ${cert.certificateTitle} from NP Marketing Academy. This course covers essential marketing strategies designed specifically for psychiatric nurse practitioners in private practice.`;
      case 'twitter':
        return `Just earned my ${cert.courseTitle} certificate from @NPMarketingHub \ud83c\udf93 Free marketing courses built for PMHNPs. #PMHNP #NursingEducation #PracticeGrowth`;
    }
  };

  const handleShare = (platform: 'facebook' | 'linkedin' | 'twitter' | 'clipboard') => {
    const text = platform !== 'clipboard' ? getShareText(platform) : '';

    switch (platform) {
      case 'facebook':
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(certUrl)}&quote=${encodeURIComponent(text)}`,
          '_blank',
          'width=600,height=400'
        );
        break;
      case 'linkedin':
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`,
          '_blank',
          'width=600,height=400'
        );
        break;
      case 'twitter':
        window.open(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(certUrl)}`,
          '_blank',
          'width=600,height=400'
        );
        break;
      case 'clipboard':
        navigator.clipboard.writeText(certUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        break;
    }

    setShowShareMenu(false);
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
          <h1 className="text-xl font-bold text-gray-900 mb-2">Certificate Not Found</h1>
          <p className="text-gray-500 mb-4">This certificate link may be invalid or expired.</p>
          <Link href="/" className="text-[#23864f] hover:underline text-sm">Visit NP Sprout</Link>
        </div>
      </div>
    );
  }

  const dateStr = new Date(cert.completedAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  const courseHook = COURSE_HOOKS[cert.courseSlug] || '';
  // Attribute sign-ups from this shared page back to the certificate holder.
  const refQuery = cert.referralCode ? `?ref=${encodeURIComponent(cert.referralCode)}` : '';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8 sm:py-12">
        {/* Certificate Card */}
        <div className="bg-white border-2 border-[#23864f]/20 rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-[#23864f] px-6 py-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <GraduationCap className="w-5 h-5 text-white/80" />
              <span className="text-xs font-medium text-white/80 tracking-widest uppercase">NP Marketing Academy</span>
            </div>
            <h1 className="text-xl font-bold text-white">Certificate of Completion</h1>
          </div>

          <div className="px-6 py-8 text-center">
            <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-amber-600" />
            </div>

            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Presented To</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">{cert.holderName}</h2>

            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">For Successfully Completing</p>
            <h3 className="text-lg font-semibold text-[#23864f] mb-2">{cert.certificateTitle}</h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">{cert.courseDescription}</p>

            <div className="flex items-center justify-center gap-6 text-sm text-gray-500 mb-6">
              <div className="flex items-center gap-1"><BookOpen className="w-4 h-4" /> {cert.lessonCount} lessons</div>
              <div className="flex items-center gap-1"><Clock className="w-4 h-4" /> {cert.estimatedMinutes} min</div>
              <div className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-green-500" /> Passed</div>
            </div>

            <div className="border-t border-gray-200 pt-4 flex items-center justify-between text-xs text-gray-400">
              <span>Certificate #{cert.certificateNumber}</span>
              <span>{dateStr}</span>
            </div>

            <div className="mt-5 border-t border-gray-100 pt-5">
              <AccreditationBanner variant="compact" />
            </div>
          </div>
        </div>

        {/* Share Section */}
        <div className="mt-6 bg-white border border-gray-200 rounded-xl p-6">
          <div className="text-center mb-4">
            <h3 className="font-semibold text-gray-900 mb-1">Share Your Achievement</h3>
            <p className="text-sm text-gray-500">Let your colleagues know about your new certification</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {/* Facebook - Primary */}
            <button
              onClick={() => handleShare('facebook')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1877F2] text-white rounded-lg text-sm font-medium hover:bg-[#166FE5] transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              Share on Facebook
            </button>

            {/* LinkedIn */}
            <button
              onClick={() => handleShare('linkedin')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0A66C2] text-white rounded-lg text-sm font-medium hover:bg-[#004182] transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              LinkedIn
            </button>

            {/* Twitter/X */}
            <button
              onClick={() => handleShare('twitter')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
              X / Twitter
            </button>

            {/* Copy Link */}
            <button
              onClick={() => handleShare('clipboard')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>

          {/* Facebook Group tip */}
          <div className="mt-4 bg-violet-50 border border-violet-100 rounded-lg p-3">
            <p className="text-xs text-violet-800">
              <strong>Tip:</strong> Share in your PMHNP Facebook Groups! Posts with certificates get great engagement from fellow practitioners.
            </p>
          </div>
        </div>

        {/* Course-specific CTA */}
        <div className="mt-6 bg-white border border-gray-200 rounded-xl p-6 text-center">
          <h3 className="font-semibold text-gray-900 mb-2">Want to earn your own certificate?</h3>
          {courseHook && (
            <p className="text-sm font-medium text-[#23864f] mb-2">Did you know? {courseHook}</p>
          )}
          <p className="text-sm text-gray-500 mb-4">
            This course is <strong>100% free</strong> and built specifically for psychiatric nurse practitioners in private practice.
          </p>
          <a
            href={`/academy/${cert.courseSlug}${refQuery}`}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#23864f] text-white rounded-lg text-sm font-semibold hover:bg-[#23864f]/90 transition-colors"
          >
            Start This Course Free <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {/* Powered by footer */}
        <div className="mt-8 text-center">
          <Link
            href="/"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            Powered by NP Sprout
          </Link>
        </div>
      </div>
    </div>
  );
}
