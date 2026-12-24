/**
 * Website health snapshot: Google PageSpeed Insights (mobile) + Google review rating.
 * PageSpeed uses PAGESPEED_API_KEY, falling back to the Google Maps key (the
 * "PageSpeed Insights API" must be enabled on that Google Cloud project).
 */
export interface PageSpeedResult {
  ok: boolean;
  performance?: number;
  seo?: number;
  accessibility?: number;
  bestPractices?: number;
  lcpSeconds?: number;
  error?: string;
}
export interface ReviewsResult {
  ok: boolean;
  rating?: number;
  count?: number;
  mapsUrl?: string;
  error?: string;
}
export interface HealthSnapshot {
  checkedAt: string;
  url: string;
  pagespeed: PageSpeedResult;
  reviews: ReviewsResult;
}

function pct(v: unknown): number | undefined {
  return typeof v === 'number' ? Math.round(v * 100) : undefined;
}

export async function runPageSpeed(url: string): Promise<PageSpeedResult> {
  const key = process.env.PAGESPEED_API_KEY || process.env.GOOGLE_PLACES_API_KEY || '';
  const qs = new URLSearchParams({ url, strategy: 'mobile' });
  for (const c of ['performance', 'seo', 'accessibility', 'best-practices']) qs.append('category', c);
  if (key) qs.set('key', key);
  try {
    const res = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${qs}`, { signal: AbortSignal.timeout(90_000), cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg: string = data?.error?.message || `HTTP ${res.status}`;
      if (/not been used|disabled/i.test(msg)) return { ok: false, error: 'The PageSpeed Insights API is not enabled on the Google key yet.' };
      if (res.status === 429) return { ok: false, error: 'Google PageSpeed is rate-limited right now. Try again later.' };
      return { ok: false, error: msg.slice(0, 160) };
    }
    const cats = data?.lighthouseResult?.categories ?? {};
    const lcp = data?.lighthouseResult?.audits?.['largest-contentful-paint']?.numericValue;
    return {
      ok: true,
      performance: pct(cats.performance?.score),
      seo: pct(cats.seo?.score),
      accessibility: pct(cats.accessibility?.score),
      bestPractices: pct(cats['best-practices']?.score),
      lcpSeconds: typeof lcp === 'number' ? Math.round(lcp / 100) / 10 : undefined,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'PageSpeed took too long to respond.' : 'PageSpeed check failed.' };
  }
}

export async function fetchGoogleReviews(placeId: string | null | undefined): Promise<ReviewsResult> {
  if (!placeId) return { ok: false, error: 'Add your Google Place ID in Reviews to show your rating.' };
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { ok: false, error: 'Google key not configured.' };
  try {
    const qs = new URLSearchParams({ place_id: placeId, fields: 'rating,user_ratings_total,url', key });
    const res = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${qs}`, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (data?.status !== 'OK') return { ok: false, error: `Google returned ${data?.status || res.status}.` };
    return { ok: true, rating: data.result?.rating, count: data.result?.user_ratings_total ?? 0, mapsUrl: data.result?.url };
  } catch {
    return { ok: false, error: 'Could not reach Google.' };
  }
}
