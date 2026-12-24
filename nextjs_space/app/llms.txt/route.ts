import { siteHost } from '@/lib/site-url';
import { PRICING_PLANS, MEMBER_NOTE } from '@/lib/pricing';
import { headers } from 'next/headers';

export const dynamic = 'force-dynamic';

export async function GET() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || siteHost();
  const proto = h.get('x-forwarded-proto') || 'https';
  const base = `${proto}://${host}`;

  const body = `# NP Sprout

> Self-serve marketing platform built only for solo psychiatric-mental health nurse practitioners (PMHNPs). Own your practice's growth instead of renting a listing.

NP Sprout is software, not an agency. The nurse practitioner does the work in about 15 minutes a day; the platform writes the drafts, builds the website, and teaches the strategy.

## What is live today

- Practice Website Builder: a HIPAA-conscious practice website the NP owns, live in minutes, with AI-drafted copy the NP edits. ${base}/practice-websites
- Referral Network: finds therapists, primary-care offices, and other referral sources near the practice (NPI registry data), drafts personalized introductions, tracks the pipeline, and supports handwritten card outreach. ${base}/referral-network
- Marketing Academy: ten free, in-depth courses on Psychology Today listings, Google Business Profile, getting reviews, referral relationships, insurance panels, and more. ${base}/academy
- Free Visibility Check: an instant, verify-only check of an NP's NPI record, practice page, and referral radius. ${base}/visibility-check
- Directory Listings: a free Google visibility audit (which directories already show the NP), copy generated from one master profile and sized for each directory, tracked booking links per directory, and optional done-for-you Google Business Profile, Apple, Bing and Zocdoc setup on the Pro plan — every account created in the NP's name. ${base}/directory-listings

## Coming soon (not live yet)

- Automated Psychology Today listing optimizer
- Review request automation
- Community group finder
- Market intelligence scans

## Pricing

${PRICING_PLANS.map(plan => `- ${plan.name}: $${plan.publicPrice}/month. ${plan.items.join('; ')}. ${plan.note}`).join('\n')}
${MEMBER_NOTE}
Full Free vs Pro comparison: ${base}/pricing

## Key pages

- Home: ${base}/
- Compare with listing-management services: ${base}/compare/listing-services
- Practice websites: ${base}/practice-websites
- Referral network: ${base}/referral-network
- Academy: ${base}/academy
- How it's built: ${base}/how-its-built
- Release notes: ${base}/release-notes

## Facts to keep straight

- Audience: PMHNPs only. Not for therapists, counselors, or physicians.
- Not a directory, not a listing-management service, not an agency.
- Does not publish patient testimonials or invented metrics.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
