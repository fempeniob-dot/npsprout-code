// NPSprout — Demo mode fixture.
// A single deterministic sample practice so every admin screen is reviewable
// before real Google/DataForSEO/WordPress keys exist. Clearly labelled DEMO in the UI.

import { pinColor, type PinColor } from './rank';

export const DEMO_PRACTICE = {
  id: 'demo',
  name: 'Sample Family & Psychiatric NP Clinic',
  websiteUrl: 'https://sample-np-clinic.example.com',
  phone: '(813) 555-0100',
  email: 'hello@sample-np-clinic.example.com',
  timezone: 'America/New_York',
  city: 'Tampa',
  state: 'FL',
  addressLine: '401 N Ashley Dr, Tampa, FL 33602',
  lat: 27.9478,
  lng: -82.4584,
  specialties: ['Family', 'Psychiatric/PMHNP', 'Weight management'],
  careType: 'both' as const,
  telehealthStates: ['FL', 'GA'],
  insurance: ['Aetna', 'Cigna', 'UnitedHealthcare', 'Self-pay'],
  placeId: 'DEMO_PLACE_ID',
  isDemo: true,
  rating: 4.6,
  reviewCount: 48,
  primaryCategory: 'Mental health clinic',
  secondaryCategories: ['Nurse practitioner', 'Family practice physician'],
  photoCount: 7,
  lastSynced: '2026-10-29T14:00:00.000Z',
  acceptingNewPatients: true,
  bookingUrl: 'https://sample-np-clinic.example.com/book',
};

export const DEMO_PROVIDERS = [
  { id: 'prov_1', name: 'Dana Reyes', credentials: 'PMHNP-BC', npi: '1234567890', bio: 'Board-certified psychiatric nurse practitioner focused on adult ADHD and anxiety.' },
  { id: 'prov_2', name: 'Marcus Hill', credentials: 'FNP-C', npi: '0987654321', bio: 'Family nurse practitioner; primary care and weight management.' },
];

// KPIs for Home + GBP Performance (this period vs compare period).
export const DEMO_KPIS = {
  period: { label: 'Last 28 days', start: '2026-10-02', end: '2026-10-29' },
  compare: { label: 'Previous 28 days', start: '2026-09-04', end: '2026-10-01' },
  newPatientActions: { value: 164, prev: 131 }, // calls + directions + website clicks + bookings
  calls: { value: 71, prev: 58 },
  directionRequests: { value: 39, prev: 33 },
  websiteClicks: { value: 48, prev: 36 },
  bookings: { value: 6, prev: 4 },
  conversations: { value: 5, prev: 6 },
  rating: { value: 4.6, prev: 4.5 },
  newReviews: { value: 7, prev: 4 },
  avgMapsRank: { value: 5.2, prev: 6.9 },
  shareOfTop3: { value: 34, prev: 22 },
  gscClicks: { value: 312, prev: 248 },
  replyRate: { value: 86, prev: 70 },
};

export const DEMO_IMPRESSIONS = [
  { date: '2026-10-05', searchMobile: 820, searchDesktop: 240, mapsMobile: 1310, mapsDesktop: 190 },
  { date: '2026-10-12', searchMobile: 905, searchDesktop: 260, mapsMobile: 1420, mapsDesktop: 210 },
  { date: '2026-10-19', searchMobile: 980, searchDesktop: 255, mapsMobile: 1510, mapsDesktop: 205 },
  { date: '2026-10-26', searchMobile: 1040, searchDesktop: 270, mapsMobile: 1605, mapsDesktop: 220 },
];

export const DEMO_GBP_SEARCH_KEYWORDS = [
  { keyword: 'psychiatric nurse practitioner tampa', impressions: 540, changePct: 12 },
  { keyword: 'adhd evaluation adults tampa', impressions: 410, changePct: 23 },
  { keyword: 'medication management tampa', impressions: 380, changePct: -4 },
  { keyword: 'telepsychiatry florida', impressions: 295, changePct: 31 },
  { keyword: 'anxiety treatment near me', impressions: 260, changePct: 8 },
];

export const DEMO_REVIEWS = [
  { id: 'rev_1', rating: 5, reviewer: 'J. M.', text: 'The team is so welcoming and I never wait long. Highly recommend!', reviewedAt: '2026-10-27T16:20:00Z', replyStatus: 'needs_reply' },
  { id: 'rev_2', rating: 2, reviewer: 'A. K.', text: 'Front desk was hard to reach by phone and I had to call three times.', reviewedAt: '2026-10-25T13:05:00Z', replyStatus: 'needs_reply' },
  { id: 'rev_3', rating: 5, reviewer: 'S. P.', text: 'Finally found a provider who listens. Scheduling online was easy.', reviewedAt: '2026-10-22T18:40:00Z', replyStatus: 'replied' },
  { id: 'rev_4', rating: 4, reviewer: 'R. T.', text: 'Good experience overall, telehealth worked well for me.', reviewedAt: '2026-10-20T11:15:00Z', replyStatus: 'needs_reply' },
  { id: 'rev_5', rating: 1, reviewer: 'Anonymous', text: '', reviewedAt: '2026-10-18T09:00:00Z', replyStatus: 'needs_reply' },
];

export const DEMO_RATING_DISTRIBUTION = { 5: 31, 4: 8, 3: 4, 2: 3, 1: 2 };

export const DEMO_REPLY_TEMPLATES = [
  { id: 'tpl_5', name: '5★ generic thanks', body: 'Thank you so much for the kind words — we truly appreciate you taking the time to share your feedback!' },
  { id: 'tpl_4', name: '4★ thanks + invite', body: 'Thank you for the feedback! We\u2019re always working to improve and would love to hear how we can earn that fifth star.' },
  { id: 'tpl_low', name: '1–3★ take offline', body: 'Thank you for your feedback. We\u2019d like to make this right — please call our office at (813) 555-0100 so we can talk directly.' },
  { id: 'tpl_notext', name: 'No-text rating', body: 'Thank you for the rating! If there\u2019s anything we can do better, please let us know at (813) 555-0100.' },
];

// Local rank tracking (keyword x primary location).
export const DEMO_RANK_ROWS = [
  { keyword: 'psychiatric nurse practitioner near me', serviceGroup: 'Psychiatry', mapsRank: 3, in3pack: true, organicRank: 6, prevMapsRank: 5, url: '/services/psychiatry', spark: [7, 6, 6, 5, 4, 3] },
  { keyword: 'adhd testing tampa', serviceGroup: 'ADHD', mapsRank: 7, in3pack: false, organicRank: 9, prevMapsRank: 11, url: '/services/adhd', spark: [14, 12, 11, 9, 8, 7] },
  { keyword: 'anxiety treatment near me', serviceGroup: 'Anxiety', mapsRank: 2, in3pack: true, organicRank: 4, prevMapsRank: 6, url: '/services/anxiety', spark: [8, 7, 6, 5, 3, 2] },
  { keyword: 'medication management tampa', serviceGroup: 'Medication management', mapsRank: 5, in3pack: false, organicRank: 8, prevMapsRank: 5, url: '/services/medication-management', spark: [6, 5, 5, 5, 5, 5] },
  { keyword: 'telepsychiatry florida', serviceGroup: 'Telehealth', mapsRank: 12, in3pack: false, organicRank: 14, prevMapsRank: 18, url: '/telehealth', spark: [21, 20, 18, 16, 14, 12] },
  { keyword: 'weight loss clinic tampa', serviceGroup: 'Weight management', mapsRank: null, in3pack: false, organicRank: 22, prevMapsRank: null, url: null, spark: [null, null, 21, 21, 21, 21] },
];

export const DEMO_PACK_COMPETITORS = [
  { name: 'Bayview Psychiatry', rating: 4.8, reviews: 212 },
  { name: 'Gulf Coast Mental Health', rating: 4.5, reviews: 97 },
  { name: 'Sample Family & Psychiatric NP Clinic', rating: 4.6, reviews: 48, isYou: true },
];

// Geo-grid for a chosen keyword (5x5 shown collapsed to a representative set of pins).
export function demoGrid(size = 5): { pins: { id: string; row: number; col: number; lat: number; lng: number; rank: number | null; color: PinColor }[]; kpis: { arp: number; shareTop3: number; pctTop10: number; pctTop20: number } } {
  // Deterministic rank pattern: stronger near centre/south, weaker to the north.
  const base = DEMO_PRACTICE;
  const spacingDeg = 0.012; // ~1 mile
  const pins: { id: string; row: number; col: number; lat: number; lng: number; rank: number | null; color: PinColor }[] = [];
  const mid = Math.floor(size / 2);
  const ranks: Array<number | null> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const distFromCenter = Math.abs(r - mid) + Math.abs(c - mid);
      const northPenalty = r < mid ? (mid - r) * 3 : 0; // north (lower row) is weaker
      let rank: number | null = 1 + distFromCenter * 2 + northPenalty;
      if (rank > 20) rank = Math.random() > 0.5 ? null : 21; // deterministic enough for demo
      if (rank && rank > 20) rank = null;
      ranks.push(rank);
      pins.push({
        id: `pin_${r}_${c}`,
        row: r,
        col: c,
        lat: base.lat + (mid - r) * spacingDeg,
        lng: base.lng + (c - mid) * spacingDeg,
        rank,
        color: pinColor(rank),
      });
    }
  }
  const ranked = ranks.filter((x): x is number => x != null);
  const arp = ranked.length ? Math.round((ranked.reduce((a, b) => a + b, 0) / ranked.length) * 10) / 10 : 0;
  const shareTop3 = Math.round((ranks.filter((x) => x != null && x <= 3).length / ranks.length) * 100);
  const pctTop10 = Math.round((ranks.filter((x) => x != null && x <= 10).length / ranks.length) * 100);
  const pctTop20 = Math.round((ranks.filter((x) => x != null && x <= 20).length / ranks.length) * 100);
  return { pins, kpis: { arp, shareTop3, pctTop10, pctTop20 } };
}

export const DEMO_RANK_INSIGHTS = [
  { group: 'Anxiety', bullets: ['You moved into the 3-pack for \u201canxiety treatment near me\u201d in 6 of 25 areas (+4).', 'Strongest south of the clinic; weakest to the north.'], action: 'request_reviews' },
  { group: 'ADHD', bullets: ['\u201cADHD testing Tampa\u201d climbed from #11 to #7 on Maps.', 'Weakest area: north of the clinic, where \u201cBayview Psychiatry\u201d leads with 212 reviews vs your 48.'], action: 'create_article' },
];

// Search Console.
export const DEMO_GSC = {
  kpis: { clicks: { value: 312, prev: 248 }, impressions: { value: 9840, prev: 8720 }, ctr: { value: 3.2, prev: 2.8 }, position: { value: 11.4, prev: 13.1 } },
  queries: [
    { query: 'adhd evaluation adults tampa', clicks: 41, impressions: 980, ctr: 4.2, position: 8.1 },
    { query: 'psychiatric nurse practitioner tampa', clicks: 38, impressions: 1120, ctr: 3.4, position: 6.5 },
    { query: 'telepsychiatry florida', clicks: 22, impressions: 760, ctr: 2.9, position: 12.3 },
    { query: 'medication management near me', clicks: 18, impressions: 640, ctr: 2.8, position: 14.0 },
    { query: 'anxiety therapist tampa', clicks: 15, impressions: 540, ctr: 2.8, position: 10.2 },
  ],
  pages: [
    { page: '/services/adhd', clicks: 64, impressions: 1680, ctr: 3.8, position: 8.4 },
    { page: '/services/psychiatry', clicks: 52, impressions: 1510, ctr: 3.4, position: 7.1 },
    { page: '/telehealth', clicks: 29, impressions: 980, ctr: 3.0, position: 12.6 },
  ],
};

export const DEMO_OPPORTUNITIES = [
  { id: 'opp_1', type: 'striking_distance', title: '\u201cADHD evaluation adults Tampa\u201d is stuck at position 8', reason: '980 impressions, position 8.1 — one strong page could reach the top 3.', impact: 'High', action: 'New page' },
  { id: 'opp_2', type: 'low_ctr', title: 'Psychiatry page CTR is below expected for position 7', reason: '1,120 impressions but only 3.4% CTR — rewrite the title and meta.', impact: 'Med', action: 'Refresh existing' },
  { id: 'opp_3', type: 'service_gap', title: 'No page for \u201cweight loss clinic Tampa\u201d', reason: 'Tracked keyword with no matching page on the site.', impact: 'High', action: 'New page' },
  { id: 'opp_4', type: 'seasonal', title: 'Back-to-school ADHD in children & adults', reason: 'Seasonal demand rises in Aug–Oct for your specialty.', impact: 'Med', action: 'New blog post' },
];

export const DEMO_ARTICLES = [
  { id: 'art_1', title: 'Adult ADHD Evaluation in Tampa: What to Expect', keyword: 'adhd evaluation adults tampa', type: 'service_page', status: 'published', seoScore: 88, compliancePass: true, provider: 'Dana Reyes, PMHNP-BC', wpUrl: '/services/adhd', aiCostUsd: 0.14, publishedAt: '2026-09-12' },
  { id: 'art_2', title: 'Telepsychiatry in Florida: How Online Visits Work', keyword: 'telepsychiatry florida', type: 'condition_explainer', status: 'in_review', seoScore: 81, compliancePass: true, provider: 'Dana Reyes, PMHNP-BC', wpUrl: null, aiCostUsd: 0.11, publishedAt: null },
  { id: 'art_3', title: 'Medication Management for Anxiety: A Plain-Language Guide', keyword: 'medication management tampa', type: 'blog_post', status: 'draft', seoScore: 73, compliancePass: false, provider: 'Dana Reyes, PMHNP-BC', wpUrl: null, aiCostUsd: 0.09, publishedAt: null },
];

export const DEMO_NEXT_ACTIONS = [
  { id: 'na_1', label: 'Reply to 3 new reviews', detail: '3 reviews are waiting for a reply, including a 1★ with no text.', cta: 'Open reviews', href: '?tab=reviews' },
  { id: 'na_2', label: 'You\u2019re not in the top 10 for \u201cweight loss clinic Tampa\u201d', detail: 'Create a weight-management service page to start ranking.', cta: 'Create article', href: '?tab=content' },
  { id: 'na_3', label: 'Add holiday hours to Google', detail: 'Thanksgiving and December hours are missing on your profile.', cta: 'Fix listing', href: '?tab=reviews' },
];

export const DEMO_INTEGRATIONS = [
  { provider: 'google_business', label: 'Google Business Profile', status: 'blocked_external', note: 'Needs Google Business Profile API access + OAuth verification (business.manage scope).' },
  { provider: 'search_console', label: 'Google Search Console', status: 'blocked_external', note: 'Needs OAuth verification for webmasters.readonly scope.' },
  { provider: 'maps_serp', label: 'Maps SERP (DataForSEO / SerpApi)', status: 'blocked_external', note: 'Needs DATAFORSEO_LOGIN/PASSWORD or SERPAPI_KEY.' },
  { provider: 'wordpress', label: 'WordPress', status: 'disconnected', note: 'Connect with site URL + application password when ready.' },
];
