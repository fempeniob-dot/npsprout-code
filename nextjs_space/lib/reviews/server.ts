/**
 * Reviews & reputation — server helpers (roadmap Feature 2).
 *
 * Today the review feed comes from the Google Places Details API (the practice's
 * public rating, total count and its five most recent reviews). Replying through
 * Google and the full history need Business Profile API access, which Google grants
 * per project on request; until then approved replies are copied and posted by hand
 * from the practice's Google listing.
 */

import { createHash } from 'crypto';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { generateStructured } from '@/lib/ai/structured';
import { checkReviewReply, type ComplianceResult } from '@/lib/npsprout/compliance';
import { getReviewProvider } from '@/lib/integrations/reviews';

const PLACES_KEY = () => process.env.GOOGLE_PLACES_API_KEY || '';

export const REMINDER_AFTER_DAYS = 3;

// ---------------------------------------------------------------------------
// Google Places
// ---------------------------------------------------------------------------

export type PlaceHit = { placeId: string; name: string; address: string; rating?: number; count?: number };

export async function searchPlaces(query: string): Promise<PlaceHit[]> {
  const key = PLACES_KEY();
  if (!key || !query.trim()) return [];
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount',
    },
    body: JSON.stringify({ textQuery: query.trim(), maxResultCount: 6, regionCode: 'US' }),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  const places: any[] = Array.isArray(data?.places) ? data.places : [];
  return places.map((p) => ({
    placeId: String(p.id),
    name: String(p.displayName?.text || ''),
    address: String(p.formattedAddress || ''),
    rating: typeof p.rating === 'number' ? p.rating : undefined,
    count: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
  }));
}

export type PlaceSnapshot = {
  name: string;
  rating: number | null;
  count: number;
  mapsUrl: string | null;
  reviews: { key: string; author: string; photo: string | null; rating: number; text: string; publishedAt: Date }[];
};

export async function fetchPlaceSnapshot(placeId: string): Promise<{ ok: true; place: PlaceSnapshot } | { ok: false; error: string }> {
  const key = PLACES_KEY();
  if (!key) return { ok: false, error: 'Google key not configured.' };
  try {
    const qs = new URLSearchParams({
      place_id: placeId,
      fields: 'name,rating,user_ratings_total,url,reviews',
      reviews_sort: 'newest',
      key,
    });
    const res = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${qs}`, {
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (data?.status !== 'OK') return { ok: false, error: `Google returned ${data?.status || res.status}.` };
    const r = data.result || {};
    const reviews = (Array.isArray(r.reviews) ? r.reviews : []).map((rv: any) => {
      const author = String(rv.author_name || 'Google user');
      const time = Number(rv.time || 0);
      return {
        key: createHash('sha1').update(`${author}|${time}`).digest('hex').slice(0, 24),
        author,
        photo: rv.profile_photo_url ? String(rv.profile_photo_url) : null,
        rating: Math.max(1, Math.min(5, Number(rv.rating || 0))),
        text: String(rv.text || '').trim(),
        publishedAt: new Date(time * 1000),
      };
    });
    return {
      ok: true,
      place: {
        name: String(r.name || ''),
        rating: typeof r.rating === 'number' ? r.rating : null,
        count: Number(r.user_ratings_total || 0),
        mapsUrl: r.url ? String(r.url) : null,
        reviews,
      },
    };
  } catch {
    return { ok: false, error: 'Could not reach Google.' };
  }
}

/** Pull the latest public reviews for a practice and store the ones we have not seen. */
export async function syncReviews(userId: string, placeId: string) {
  const snap = await fetchPlaceSnapshot(placeId);
  if (!snap.ok) return { ok: false as const, error: snap.error };
  let added = 0;
  for (const rv of snap.place.reviews) {
    const existing = await prisma.practiceReview.findUnique({
      where: { userId_source_externalKey: { userId, source: 'google', externalKey: rv.key } },
      select: { id: true },
    });
    if (existing) continue;
    await prisma.practiceReview.create({
      data: {
        userId,
        source: 'google',
        externalKey: rv.key,
        authorName: rv.author,
        authorPhoto: rv.photo,
        rating: rv.rating,
        text: rv.text || null,
        publishedAt: rv.publishedAt,
      },
    });
    added += 1;
  }
  return { ok: true as const, added, place: snap.place };
}

// ---------------------------------------------------------------------------
// AI reply drafts
// ---------------------------------------------------------------------------

const ReplySchema = z.object({
  reply: z.string().describe('The review reply, 4 sentences or fewer, warm, HIPAA-safe.'),
});

export async function draftReply(a: {
  practiceName: string;
  phone?: string | null;
  rating: number;
  reviewText: string | null;
  authorName?: string | null;
  instruction?: string;
}): Promise<{ reply: string; compliance: ComplianceResult }> {
  const system = [
    'You write public Google review replies for a US nurse-practitioner practice.',
    `Practice: ${a.practiceName}.${a.phone ? ` Office phone ${a.phone}.` : ''}`,
    'HIPAA rules (critical): never confirm the reviewer is or was a patient; never mention any',
    'condition, treatment, visit, appointment, medication, diagnosis or health detail — even if the',
    'review does. Thank them generically. For 1–3 star reviews, be calm and empathetic and invite them',
    'to call the office so the team can make it right. Never argue or explain.',
    'Use the reviewer\'s first name only. 4 sentences or fewer. No hashtags, no emojis, no sign-off line.',
  ].join(' ');

  const ask = async (extra = '') => {
    const user = [
      `Reviewer first name: ${(a.authorName || 'there').split(' ')[0]}.`,
      `Rating: ${a.rating} star(s).`,
      a.reviewText ? `Review: "${a.reviewText.slice(0, 1500)}"` : 'The review has no text (rating only).',
      a.instruction ? `Also: ${a.instruction.slice(0, 300)}.` : '',
      extra,
    ]
      .filter(Boolean)
      .join('\n');
    const res = await generateStructured(ReplySchema, system, user, { label: 'review_reply', temperature: 0.4, maxTokens: 400 });
    return res.data.reply.trim();
  };

  let reply = await ask();
  let compliance = checkReviewReply(reply);
  if (!compliance.pass) {
    reply = await ask(
      `Your previous draft broke the HIPAA rules (${compliance.flags.map((f) => f.message).join('; ')}). Rewrite it generically with no patient or health references.`
    );
    compliance = checkReviewReply(reply);
  }
  return { reply, compliance };
}

// ---------------------------------------------------------------------------
// Review requests
// ---------------------------------------------------------------------------

export function reviewLinkFor(placeId: string) {
  return getReviewProvider('google').generateReviewLink(placeId).url;
}

export function requestMessage(a: { recipientName: string; practiceName: string; reviewLink: string; channel: 'sms' | 'email'; reminder?: boolean }) {
  const first = a.recipientName.trim().split(/\s+/)[0] || 'there';
  if (a.channel === 'sms') {
    return a.reminder
      ? `Hi ${first}, a quick follow-up from ${a.practiceName}. If you have a minute, a Google review helps others find care: ${a.reviewLink}`
      : `Hi ${first}, thank you for trusting ${a.practiceName}. If you had a good experience, a short Google review helps others find quality care: ${a.reviewLink}`;
  }
  return a.reminder
    ? [
        `Hi ${first},`,
        '',
        `A quick follow-up from ${a.practiceName}. If you have a minute, a short Google review helps others in our community find care:`,
        a.reviewLink,
        '',
        `Thank you — it truly makes a difference.`,
        `${a.practiceName}`,
      ].join('\n')
    : [
        `Hi ${first},`,
        '',
        `Thank you for trusting ${a.practiceName}. If you had a good experience, we'd appreciate a short Google review — it helps others find quality care:`,
        a.reviewLink,
        '',
        `Thank you for taking the time.`,
        `${a.practiceName}`,
      ].join('\n');
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function requestEmailHtml(a: { recipientName: string; practiceName: string; reviewLink: string; reminder?: boolean }) {
  const first = escapeHtml(a.recipientName.trim().split(/\s+/)[0] || 'there');
  const practice = escapeHtml(a.practiceName);
  const lead = a.reminder
    ? `A quick follow-up from ${practice}. If you have a minute, a short Google review helps others in our community find care.`
    : `Thank you for trusting ${practice}. If you had a good experience, we'd appreciate a short Google review — it helps others find quality care.`;
  return `<!doctype html><html><body style="margin:0;background:#faf8f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2b2824">
<div style="max-width:520px;margin:0 auto;padding:40px 24px">
  <p style="font-size:17px;line-height:1.6;margin:0 0 16px">Hi ${first},</p>
  <p style="font-size:17px;line-height:1.6;margin:0 0 24px">${lead}</p>
  <p style="margin:0 0 28px"><a href="${a.reviewLink}" style="display:inline-block;background:#23864f;color:#fff;text-decoration:none;border-radius:999px;padding:12px 22px;font-size:15px">Leave a Google review</a></p>
  <p style="font-size:15px;line-height:1.6;color:#6b655c;margin:0 0 6px">Thank you for taking the time.</p>
  <p style="font-size:15px;line-height:1.6;color:#6b655c;margin:0">${practice}</p>
</div></body></html>`;
}

export async function sendRequestEmail(a: { to: string; subject: string; html: string; baseUrl: string }): Promise<{ ok: boolean; error?: string }> {
  const notificationId = process.env.NOTIF_ID_REVIEW_REQUEST;
  if (!notificationId) return { ok: false, error: 'Review request email is not configured.' };
  if (!process.env.ABACUSAI_API_KEY) return { ok: false, error: 'Email service key is not configured.' };
  let host = '';
  try {
    host = new URL(a.baseUrl).hostname;
  } catch {
    host = '';
  }
  const payload: Record<string, unknown> = {
    app_id: process.env.WEB_APP_ID,
    notification_id: notificationId,
    subject: a.subject,
    body: a.html,
    is_html: true,
    recipient_email: a.to,
  };
  if (host && !/^(localhost|127\.|0\.0\.0\.0)/.test(host)) payload.sender_email = `noreply@${host}`;
  try {
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({} as Record<string, unknown>));
    if (data?.success) return { ok: true };
    return { ok: false, error: (data?.message as string) || (data?.error as string) || `Email service returned HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Email service unreachable' };
  }
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

export function median(nums: number[]) {
  if (!nums.length) return null;
  const s = [...nums].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
