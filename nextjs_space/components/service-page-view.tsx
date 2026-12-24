'use client';

import { Brain, Calendar, ArrowLeft, Phone, Mail } from 'lucide-react';
import { cleanText, toParagraphs } from '@/lib/sanitize-content';
import { WebsiteActivity } from '@/components/website-activity';
import { WebsiteMobileBooking } from '@/components/website-mobile-booking';
import { brandAttributes, validBookingUrl } from '@/lib/website-experience';
import { fontVars, getFontPairing } from '@/lib/website-theme-presets';
import brandStyles from './website-brand.module.css';

interface ServicePageData {
  title: string;
  slug: string;
  heroHeadline: string | null;
  content: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}

interface ServicePageViewProps {
  page: ServicePageData;
  trackingToken?: string | null;
  settings: {
    slug: string;
    brandStyle?: Record<string, string> | null;
    fontPairing?: string | null;
    stickyBooking?: boolean;
    primaryColor: string | null;
    bookingUrl: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    servicePages: Array<{ title: string; slug: string; published: boolean }>;
    user?: {
      name: string | null;
      practiceProfile: {
        practiceName: string | null;
        bookingLink: string | null;
        phone: string | null;
      } | null;
    };
  };
}

export function ServicePageView({ page, settings, trackingToken }: ServicePageViewProps) {
  const color = settings.primaryColor || '#6B46C1';
  const practiceName = settings.user?.practiceProfile?.practiceName || settings.user?.name || 'Practice';
  const bookingUrl = settings.bookingUrl || settings.user?.practiceProfile?.bookingLink;
  const otherPages = settings.servicePages.filter(p => p.slug !== page.slug && p.published);

  return (
    <div className={`min-h-screen bg-white ${brandStyles.site} ${settings.stickyBooking && validBookingUrl(bookingUrl) ? brandStyles.hasSticky : ''}`} {...brandAttributes(settings.brandStyle)} style={{ ...fontVars(settings.fontPairing), ['--site-color' as string]: color }}>
      {getFontPairing(settings.fontPairing).googleHref && <link rel="stylesheet" href={getFontPairing(settings.fontPairing).googleHref} />}
      <WebsiteActivity token={trackingToken} bookingLinks={[bookingUrl]} />
      {settings.stickyBooking && validBookingUrl(bookingUrl) && <WebsiteMobileBooking href={bookingUrl!} color={color} token={trackingToken} />}
      {/* Nav */}
      <nav className="border-b" style={{ borderColor: `${color}20` }}>
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <a href={`/practice/${settings.slug}`} className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: color }}>
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold group-hover:underline" style={{ color }}>{practiceName}</span>
          </a>
          {bookingUrl && (
            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium"
              style={{ backgroundColor: color }}
            >
              <Calendar className="w-4 h-4" /> Book Appointment
            </a>
          )}
        </div>
      </nav>

      {/* Breadcrumb */}
      <div className="max-w-4xl mx-auto px-4 py-3">
        <a href={`/practice/${settings.slug}`} className="inline-flex items-center gap-1 text-sm text-gray-500 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to {practiceName}
        </a>
      </div>

      {/* Hero */}
      <section className="py-16 px-4" style={{ backgroundColor: `${color}08` }}>
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl font-bold tracking-tight" style={{ color }}>
            {cleanText(page.heroHeadline) || cleanText(page.title)}
          </h1>
        </div>
      </section>

      {/* Content */}
      <section className="py-12 px-4">
        <div className="max-w-3xl mx-auto">
          {toParagraphs(page.content).length > 0 ? (
            <div className="prose prose-lg max-w-none">
              {toParagraphs(page.content).map((para, i) => (
                <p key={i} className="text-gray-700 leading-relaxed mb-4">{para}</p>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center italic">Service details coming soon.</p>
          )}
        </div>
      </section>

      {/* CTA */}
      {bookingUrl && (
        <section className="py-12 px-4" style={{ backgroundColor: `${color}08` }}>
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-4" style={{ color }}>Ready to Get Started?</h2>
            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-lg text-white font-semibold text-lg shadow-lg"
              style={{ backgroundColor: color }}
            >
              <Calendar className="w-5 h-5" /> Schedule a Consultation
            </a>
          </div>
        </section>
      )}

      {/* Other Service Pages */}
      {otherPages.length > 0 && (
        <section className="py-12 px-4">
          <div className="max-w-4xl mx-auto">
            <h3 className="text-lg font-semibold mb-4" style={{ color }}>Other Services</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {otherPages.map(sp => (
                <a
                  key={sp.slug}
                  href={`/practice/${settings.slug}/${sp.slug}`}
                  className="p-4 rounded-xl border hover:shadow-md transition-shadow"
                >
                  <p className="font-medium text-sm" style={{ color }}>{sp.title}</p>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t py-6 px-4 text-center text-sm text-gray-400">
        <p>© 2026 {practiceName}. Powered by NP Sprout.</p>
      </footer>
    </div>
  );
}
