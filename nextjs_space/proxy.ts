import { withAuth, type NextRequestWithAuth } from 'next-auth/middleware';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { sproutBuilderStageEnabled } from '@/lib/sprout-builder-stage';

// Baseline security headers. No X-Frame-Options / frame-ancestors: the app must stay
// embeddable in the platform preview iframe.
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

const authProxy = withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    // Public, read-only geographic reference data (no member information).
    if (pathname === '/api/geo/cities' || pathname === '/api/geo/zips' || pathname === '/api/billing/plans') return NextResponse.next();
    const token = req.nextauth?.token as any;
    // Directory-fulfillment reps only ever see their workspace (plus practices' public pages they list).
    if (token?.role === 'fulfillment' || token?.role === 'fulfillment_disabled') {
      const repAllowed =
        pathname.startsWith('/fulfillment') ||
        pathname.startsWith('/api/fulfillment') ||
        pathname.startsWith('/support') ||
        pathname.startsWith('/api/support/agent') ||
        pathname.startsWith('/api/auth') ||
        pathname === '/api/errors' ||
        pathname === '/api/events' ||
        pathname === '/api/health' ||
        pathname.startsWith('/_next') ||
        pathname.startsWith('/l/') ||
        pathname.startsWith('/practice/') ||
        pathname.startsWith('/site/') ||
        pathname.startsWith('/site-images/') ||
        pathname.startsWith('/images/') ||
        pathname.startsWith('/mascots/') ||
        pathname.startsWith('/favicon') ||
        pathname.startsWith('/brand/') ||
        pathname === '/manifest.webmanifest' ||
        pathname === '/icon-192.png' ||
        pathname === '/icon-512.png' ||
        pathname.startsWith('/og-image');
      if (repAllowed) return NextResponse.next();
      if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not available for team accounts' }, { status: 403 });
      return NextResponse.redirect(new URL('/fulfillment', req.url));
    }
    // Redirect users who haven't completed onboarding. Admins can always reach
    // the Admin Hub, even while previewing the app as a brand-new member.
    const adminToAdminHub = token?.role === 'admin' && pathname.startsWith('/admin');
    if (
      token &&
      !adminToAdminHub &&
      (token.onboardingStage === 'not_started' || token.onboardingStage === 'academy_pending') &&
      !pathname.startsWith('/onboarding') &&
      !pathname.startsWith('/academy-onboarding') &&
      !pathname.startsWith('/api/') &&
      !pathname.startsWith('/_next') &&
      pathname !== '/'
    ) {
      // Academy users get the lightweight academy registration
      if (token.onboardingStage === 'academy_pending') {
        return NextResponse.redirect(new URL('/academy-onboarding', req.url));
      }
      return NextResponse.redirect(new URL('/onboarding', req.url));
    }
    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;
        // Public routes
        if (
          pathname === '/' ||
          pathname === '/api/geo/cities' ||
          pathname === '/api/geo/zips' ||
          pathname === '/api/billing/plans' ||
          pathname.startsWith('/api/auth') ||
          pathname.startsWith('/api/signup') ||
          pathname.startsWith('/site/') ||
          pathname.startsWith('/practice/') ||
          pathname === '/practice-websites' ||
          pathname.startsWith('/practice-websites/') ||
          pathname === '/referral-network' ||
          pathname.startsWith('/_next') ||
          pathname.startsWith('/favicon') ||
          pathname.startsWith('/brand/') ||
          pathname.startsWith('/og-image') ||
          pathname === '/manifest.webmanifest' ||
          pathname === '/icon-192.png' ||
          pathname === '/icon-512.png' ||
          pathname.startsWith('/images/') ||
        pathname.startsWith('/mascots/') ||
          pathname.startsWith('/site-images/') ||
          pathname.startsWith('/certificate/') ||
          pathname.startsWith('/api/certificate/') ||
          pathname.startsWith('/api/referrals/track') ||
          pathname === '/sitemap.xml' ||
          pathname === '/robots.txt' ||
          pathname.startsWith('/api/email/') ||
          pathname.startsWith('/api/jobs/') ||
          pathname.startsWith('/api/concierge/') ||
          pathname === '/api/support/provider' ||
          pathname === '/api/website-contact' ||
          // Cloudflare Email Worker; checks its own shared secret.
          pathname === '/api/listing-mail/inbound' ||
          // Forward Email webhook; verifies X-Webhook-Signature or its own shared key.
          pathname === '/api/listing-mail/forwardemail' ||
          pathname === '/api/website-metrics/collect' ||
          // Stripe signs its own requests; the handler verifies the signature.
          pathname === '/api/webhooks/stripe' ||
          // Mailgun inbound email; the handler verifies the Mailgun signature.
          pathname === '/api/webhooks/mailgun/inbound' ||
          // Mailgun bounce / complaint events; the handler verifies the Mailgun signature.
          pathname === '/api/webhooks/mailgun/events' ||
          // Meta (Facebook/Instagram) messaging webhook; the handler verifies X-Hub-Signature-256.
          pathname === '/api/webhooks/meta' ||
          // Brand Voice Agent website widget (public by design; keyed per channel, origin-checked, throttled).
          pathname.startsWith('/api/brand-voice/widget/') ||
          pathname === '/brand-voice-widget-v1.js' ||
          // NP Sprout Copilot extension API: bearer-token auth inside each handler (CORS preflight must pass).
          (pathname.startsWith('/api/copilot/') && pathname !== '/api/copilot/connect') ||
          // These endpoints perform their own auth and return JSON 401s.
          ['/api/agent/browser', '/api/agent/live-feed', '/api/agent/execution', '/api/agent/vision', '/api/agent/llm', '/api/agent/llm/chat/completions', '/api/ai-team/page-agent/llm/chat/completions', '/api/ai-team/step', '/api/ai-team/approvals'].includes(pathname) ||
          pathname.startsWith('/api/visual-builder/') ||
          pathname.startsWith('/api/visual-media/') ||
          /^\/api\/website-builder\/[^/]+\/save$/.test(pathname) ||
          pathname === '/api/website-metrics' ||
          pathname === '/api/website-versions' ||
          pathname === '/api/market-intelligence/scan' ||
          pathname === '/academy' ||
          pathname.startsWith('/academy/') ||
          pathname === '/privacy' ||
          pathname === '/how-its-built' ||
          pathname === '/roadmap' ||
          pathname === '/release-notes' ||
          pathname === '/compare' ||
          pathname.startsWith('/compare/') ||
          pathname === '/visibility-check' ||
          pathname === '/directory-listings' ||
          pathname === '/pricing' ||
          pathname === '/how-it-works' ||
          pathname === '/testimonials' ||
          pathname === '/product-owner' ||
          pathname === '/api/listings/public-audit' ||
          pathname.startsWith('/l/') ||
          pathname === '/api/visibility-check' ||
          pathname === '/llms.txt' ||
          pathname === '/tools' ||
          pathname === '/site-map' ||
          pathname.startsWith('/tools/') ||
          pathname.startsWith('/downloads/') ||
          pathname === '/domains' ||
          pathname === '/implementation' ||
          pathname === '/onboarding-roadmap'
        ) {
          return true;
        }
        return !!token;
      },
    },
  }
);

export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  const path = req.nextUrl.pathname;
  if ((/^\/website-builder\/[^/]+\/stage$/.test(path) || /^\/api\/website-builder\/[^/]+\/save$/.test(path)) && !sproutBuilderStageEnabled(req.headers)) {
    return new NextResponse('Not found', { status: 404, headers: SECURITY_HEADERS });
  }
  const res = (await authProxy(req as NextRequestWithAuth, event)) ?? NextResponse.next();
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!res.headers.has(key)) res.headers.set(key, value);
  }
  return res;
}

export const config = {
  matcher: ['/((?!api/auth/|auth/|_next/static|_next/image|favicon.svg|favicon-sprout.svg|favicon-npsprout.svg|brand/|og-image.png|og-image-npsprout.png|manifest.webmanifest|icon-192.png|icon-512.png).*)'],
};
