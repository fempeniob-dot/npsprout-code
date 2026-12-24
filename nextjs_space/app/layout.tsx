import { DM_Sans, Outfit, JetBrains_Mono, Instrument_Serif, Caveat } from 'next/font/google';
import { Suspense } from 'react';
import './globals.css';
import { Toaster } from '@/components/ui/sonner';
import { ChunkLoadErrorHandler } from '@/components/chunk-load-error-handler';
import { Providers } from './providers';
import { ScrollToTop } from '@/components/scroll-to-top';
import ConciergeWidget from '@/components/concierge-widget';
import { InterfaceControlProvider } from '@/components/ai-team/interface-control';

export const dynamic = 'force-dynamic';

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-sans' });
const outfit = Outfit({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-display' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });
const instrumentSerif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif' });
const caveat = Caveat({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-hand' });

export const metadata = {
  title: {
    default: 'NP Sprout — Fill Your PMHNP Practice in 15 Minutes a Day',
    template: '%s | NP Sprout',
  },
  description:
    'The marketing automation platform built for Psychiatric Mental Health Nurse Practitioners. Guided daily moves, referral pipeline CRM, Psychology Today optimization, AI bio generation, and local market intelligence — everything you need to grow your panel without tech headaches.',
  keywords: [
    'PMHNP marketing',
    'psychiatric nurse practitioner private practice',
    'PMHNP practice builder',
    'mental health practice marketing',
    'PMHNP referral network',
    'Psychology Today optimization',
    'nurse practitioner marketing automation',
    'PMHNP patient acquisition',
    'mental health practice growth',
    'psychiatric NP private practice tools',
  ],
  authors: [{ name: 'NP Sprout' }],
  creator: 'NP Sprout',
  icons: {
    icon: [
      { url: '/favicon-npsprout.svg', type: 'image/svg+xml' },
      { url: '/brand/npsprout-icon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    shortcut: '/brand/npsprout-favicon.ico',
    apple: '/brand/npsprout-apple-touch-icon.png',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'NPSprout' },
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'NP Sprout',
    title: 'NP Sprout — Fill Your PMHNP Practice in 15 Minutes a Day',
    description:
      'The marketing automation platform built by and for PMHNPs. Daily guided marketing moves, referral CRM, AI-powered bios, and market intelligence.',
    images: [
      {
        url: '/og-image-npsprout.png',
        width: 1200,
        height: 630,
        alt: 'NP Sprout — PMHNP Practice Builder',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NP Sprout — PMHNP Practice Builder',
    description:
      'Fill your PMHNP practice panel with guided daily marketing moves, referral outreach, and AI content tools.',
    images: ['/og-image-npsprout.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = { themeColor: '#23864f' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="https://apps.abacus.ai/chatllm/appllm-lib.js" async />
      </head>
      <body suppressHydrationWarning className={`${dmSans.variable} ${outfit.variable} ${jetbrainsMono.variable} ${instrumentSerif.variable} ${caveat.variable} font-sans`}>
        <Providers>
          <InterfaceControlProvider>
          <ScrollToTop />
          <div data-app-surface>{children}</div>
          <Suspense fallback={null}>
            <ConciergeWidget />
          </Suspense>
          <Toaster />
          <ChunkLoadErrorHandler />
          </InterfaceControlProvider>
        </Providers>
      </body>
    </html>
  );
}
