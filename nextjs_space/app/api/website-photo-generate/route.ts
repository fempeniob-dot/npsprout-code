export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { readFile } from 'fs/promises';
import path from 'path';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { getFileUrl } from '@/lib/s3';
import { createS3Client, getBucketConfig } from '@/lib/aws-config';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { websitePlanAllows, normalizeWebsitePlan } from '@/lib/website-plan';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';

// Monthly allowance shared by AI photo generation, AI photo edits and AI
// backgrounds (lib/plan-limits.ts imageGenerationsPerMonth). Pro is unlimited.
// Alt-text suggestions do not count.
function monthlyLimit(plan: string): number {
  return getPlanLimits(plan).imageGenerationsPerMonth;
}
const EVENT_TYPE = 'feature_use';
const EVENT_NAME = 'website_photo_generated';
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

// Allowed output shapes, keyed by the canvas slot that asked for the photo.
const ASPECT_BY_PURPOSE: Record<string, string> = {
  hero: '16:9',
  about: '4:3',
  service: '3:2',
  gap: '16:9',
  background: '16:9',
  generic: '3:2',
};
const ALLOWED_ASPECTS = new Set(['16:9', '4:3', '3:2', '1:1', '3:4', '9:16']);

const SAFETY_RULES = 'STRICT RULES: No text, words, letters, numbers, logos or watermarks anywhere in the image. No identifiable faces of real patients, no close-up portraits, no people in visible distress or crisis, no clinical/medical procedures, no needles or medication. If people appear, show them anonymously (from behind, soft focus, or cropped) and at ease. Editorial, authentic, non-cheesy stock photography look. No collages, no split frames, no borders.';

function startOfMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

async function monthlyUsage(userId: string): Promise<number> {
  return prisma.userEvent.count({
    where: { userId, eventType: EVENT_TYPE, eventName: EVENT_NAME, createdAt: { gte: startOfMonth() } },
  });
}

/**
 * Load one of the site's own photos (our bucket or the bundled /site-images
 * library) as a data URL. Anything else is refused so the endpoint can't be
 * used to fetch arbitrary URLs.
 */
async function loadOwnImage(raw: unknown, req: NextRequest): Promise<string | null> {
  if (typeof raw !== 'string' || raw.length > 1000) return null;
  const lib = raw.match(/^\/site-images\/([a-zA-Z0-9._-]+)$/);
  if (lib) {
    const ext = lib[1].split('.').pop()?.toLowerCase() || 'jpg';
    const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    try {
      const buf = await readFile(path.join(process.cwd(), 'public', 'site-images', lib[1]));
      return `data:${type};base64,${buf.toString('base64')}`;
    } catch {
      const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
      if (!host) return null;
      const proto = req.headers.get('x-forwarded-proto') || 'https';
      return fetchAsDataUrl(`${proto}://${host}${raw}`);
    }
  }
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  const { bucketName } = getBucketConfig();
  if (url.protocol !== 'https:' || !bucketName || !url.hostname.startsWith(`${bucketName}.s3.`) || !url.hostname.endsWith('.amazonaws.com')) return null;
  return fetchAsDataUrl(url.toString());
}

async function fetchAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!type.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_SOURCE_BYTES) return null;
    return `data:${type};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const plan = normalizeWebsitePlan((session.user as any)?.plan);
  if (!websitePlanAllows(plan, 'photo-uploads')) return NextResponse.json({ allowed: false, remaining: 0, limit: 0, unlimited: false });
  const limit = monthlyLimit(plan);
  if (isUnlimited(limit)) return NextResponse.json({ allowed: true, remaining: null, limit: null, unlimited: true });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 401 });
  const used = await monthlyUsage(user.id);
  return NextResponse.json({ allowed: true, remaining: Math.max(0, limit - used), limit, unlimited: false });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const purpose: string = (body?.purpose || 'generic').toString();
    const mode: string = (body?.mode || 'generate').toString();

    // Guardrail: the provider headshot slot is upload-only. Never generate or edit a photo of a person's face.
    if (purpose === 'provider' && mode !== 'alt') {
      return NextResponse.json(
        { error: "I can't generate a photo of you \u2014 that slot is upload-only so your headshot is always really you. Use Upload to add your own photo." },
        { status: 400 },
      );
    }

    const plan = normalizeWebsitePlan((session.user as any)?.plan);
    if (!websitePlanAllows(plan, 'photo-uploads')) {
      return NextResponse.json(
        {
          error: 'AI photo tools are part of the Expanded website on Starter and Pro.',
          upgrade: 'starter',
          feature: 'photo-uploads',
        },
        { status: 403 },
      );
    }

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Image generation is not configured.' }, { status: 500 });
    }

    // Alt text suggestion (vision). Free of the monthly photo allowance.
    if (mode === 'alt') {
      const dataUrl = await loadOwnImage(body?.imageUrl, req);
      if (!dataUrl) return NextResponse.json({ error: 'Add or upload a photo first, then ask for alt text.' }, { status: 400 });
      const visionRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'gpt-5.4-mini',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: 'Write concise alt text (max 120 characters) for this photo on a mental health practice website, for screen-reader users. Describe plainly what is visible. Do not start with "image of" or "photo of". Do not guess anyone\'s identity, diagnosis or feelings. Respond with JSON: {"alt": "..."}' },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          }],
          response_format: { type: 'json_object' },
          temperature: 0.2,
          max_tokens: 200,
        }),
      });
      if (!visionRes.ok) return NextResponse.json({ error: 'Could not describe that photo. Please try again.' }, { status: 502 });
      const v = await visionRes.json();
      let alt = '';
      try { alt = String(JSON.parse(v?.choices?.[0]?.message?.content || '{}')?.alt || ''); } catch { alt = ''; }
      alt = alt.replace(/[<>]/g, '').trim().slice(0, 160);
      if (!alt) return NextResponse.json({ error: 'Could not describe that photo. Please try again.' }, { status: 502 });
      return NextResponse.json({ alt });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 401 });
    }

    // Monthly allowance (Starter capped, Pro unlimited).
    let used = 0;
    const limit = monthlyLimit(plan);
    if (!isUnlimited(limit)) {
      used = await monthlyUsage(user.id);
      if (used >= limit) {
        return NextResponse.json(
          {
            error: `You've used all ${limit} AI photos for this month. Your allowance resets next month, or upgrade to Pro for unlimited photos.`,
            limitReached: true,
            used,
            limit,
          },
          { status: 429 },
        );
      }
    }

    const instruction: string = (body?.instruction || '').toString().trim().slice(0, 500);
    const practiceName: string = (body?.practiceName || '').toString().trim().slice(0, 120);
    const specialty: string = (body?.specialty || '').toString().trim().slice(0, 120);
    const aspect: string =
      (body?.aspect && ALLOWED_ASPECTS.has(body.aspect) ? body.aspect : ASPECT_BY_PURPOSE[purpose]) || '3:2';

    // Edit an existing photo (keeps composition) when a source is supplied.
    let sourceDataUrl: string | null = null;
    if (body?.sourceUrl) {
      if (!instruction) return NextResponse.json({ error: 'Describe how the photo should change.' }, { status: 400 });
      sourceDataUrl = await loadOwnImage(body.sourceUrl, req);
      if (!sourceDataUrl) {
        return NextResponse.json({ error: 'This photo can\'t be edited with AI. Upload it again or generate a new one.' }, { status: 400 });
      }
    }

    const focus = `${specialty ? `Practice focus: ${specialty}.` : ''}${practiceName ? ` Practice: ${practiceName}.` : ''}`;
    let prompt: string;
    if (sourceDataUrl) {
      prompt = `Edit this photograph for a mental health / psychiatric practice website.
Requested change: ${instruction}.
Keep the same overall composition, setting and camera angle unless the request says otherwise. Keep it photorealistic, calm, softly lit and healthcare-appropriate.
${SAFETY_RULES}`;
    } else if (purpose === 'background') {
      prompt = `Create a calm, low-detail BACKGROUND PHOTOGRAPH that will sit behind text on a mental health / psychiatric practice website.
${instruction ? `What to show: ${instruction}.` : 'Show a softly blurred, light-filled calming interior or natural texture.'}
${focus}
Keep it soft and uncluttered with lots of even negative space, gentle light and a muted palette so overlaid text stays readable. No strong focal subject.
${SAFETY_RULES}`;
    } else {
      prompt = `Create a calm, professional, photorealistic STOCK-STYLE PHOTOGRAPH for a mental health / psychiatric practice website.
${instruction ? `What to show: ${instruction}.` : 'Show a warm, welcoming, softly lit therapy office or calming environment.'}
${focus}
Mood: reassuring, serene, trustworthy, healthcare-appropriate. Natural soft lighting, muted calming palette, generous negative space.
${SAFETY_RULES}`;
    }

    const aiRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'nano_banana_pro',
        messages: [{
          role: 'user',
          content: sourceDataUrl
            ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: sourceDataUrl } }]
            : prompt,
        }],
        modalities: ['image'],
        image_config: { num_images: 1, aspect_ratio: aspect },
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text().catch(() => '');
      console.error('[website-photo-generate] LLM error', aiRes.status, errText.slice(0, 300));
      return NextResponse.json({ error: 'Photo generation failed. Please try again.' }, { status: 502 });
    }

    const aiData = await aiRes.json();
    const dataUrl: string | undefined =
      aiData?.choices?.[0]?.message?.images?.[0]?.image_url?.url ||
      aiData?.choices?.[0]?.message?.images?.[0]?.url;

    if (!dataUrl || !dataUrl.startsWith('data:')) {
      console.error('[website-photo-generate] no image in response');
      return NextResponse.json({ error: 'The generator did not return an image. Please try again.' }, { status: 502 });
    }

    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
    if (!match) {
      return NextResponse.json({ error: 'Received an unreadable image. Please try again.' }, { status: 502 });
    }
    const contentType = match[1];
    const buffer = Buffer.from(match[2], 'base64');

    const ext = contentType.split('/')[1]?.replace('+xml', '') || 'png';
    const s3 = createS3Client();
    const { bucketName, folderPrefix } = getBucketConfig();
    const cloud_storage_path = `${folderPrefix}public/uploads/${Date.now()}-website-photo.${ext}`;
    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: cloud_storage_path,
        Body: buffer,
        ContentType: contentType,
      }),
    );
    const url = await getFileUrl(cloud_storage_path, contentType, true);

    // Record usage for the monthly allowance (best-effort).
    try {
      await prisma.userEvent.create({
        data: {
          userId: user.id,
          eventType: EVENT_TYPE,
          eventName: EVENT_NAME,
          metadata: JSON.stringify({ purpose, aspect, edit: !!sourceDataUrl }),
          page: '/website-builder',
        },
      });
    } catch (e) {
      console.error('[website-photo-generate] usage log failed', e);
    }

    const remaining = isUnlimited(limit) ? null : Math.max(0, limit - (used + 1));
    return NextResponse.json({ url, cloud_storage_path, remaining });
  } catch (e: any) {
    console.error('[website-photo-generate] error', e?.message || e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
