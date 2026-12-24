export const dynamic = 'force-dynamic';

/**
 * Image understanding for the website assistant.
 * POST { image: dataUrl } -> { analysis: { palette, tone, facts, headlineIdeas } }
 * Nothing is applied automatically: the client turns the result into chips
 * that submit ordinary assistant prompts (preview -> Keep/Discard).
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';

const LLM_URL = 'https://apps.abacus.ai/v1/chat/completions';
const MODEL_VISION = 'gpt-5.4-mini';
const MAX_BYTES = 6 * 1024 * 1024;

export type PhotoAnalysis = {
  palette: string[];
  tone: string;
  facts: { phone?: string; email?: string; address?: string; hours?: string; services?: string[] };
  headlineIdeas: string[];
};

const HEX = /^#[0-9a-f]{6}$/i;
const s = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function sanitize(raw: any): PhotoAnalysis {
  const palette = (Array.isArray(raw?.palette) ? raw.palette : [])
    .map((c: unknown) => s(c, 7).toLowerCase())
    .filter((c: string) => HEX.test(c))
    .slice(0, 5);
  const f = raw?.facts && typeof raw.facts === 'object' ? raw.facts : {};
  const services = (Array.isArray(f.services) ? f.services : []).map((x: unknown) => s(x, 60)).filter(Boolean).slice(0, 6);
  const facts: PhotoAnalysis['facts'] = {};
  if (s(f.phone, 40)) facts.phone = s(f.phone, 40);
  if (s(f.email, 120)) facts.email = s(f.email, 120);
  if (s(f.address, 200)) facts.address = s(f.address, 200);
  if (s(f.hours, 160)) facts.hours = s(f.hours, 160);
  if (services.length) facts.services = services;
  const headlineIdeas = (Array.isArray(raw?.headlineIdeas) ? raw.headlineIdeas : []).map((x: unknown) => s(x, 80)).filter(Boolean).slice(0, 3);
  return { palette, tone: s(raw?.tone, 120), facts, headlineIdeas };
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const account = await prisma.user.findUnique({ where: { id: session.user.id }, select: { plan: true } });
    if (!websitePlanAllows(account?.plan, 'ai-editing')) {
      return NextResponse.json(upgradeRequired('ai-editing'), { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const image = typeof body?.image === 'string' ? body.image : '';
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(image)) {
      return NextResponse.json({ error: 'Please upload a JPG, PNG or WEBP image.' }, { status: 400 });
    }
    if (image.length > MAX_BYTES * 1.4) {
      return NextResponse.json({ error: 'That image is too large. Please use one under 6 MB.' }, { status: 400 });
    }
    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'AI is not configured.' }, { status: 500 });

    const res = await fetch(LLM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL_VISION,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You analyze a photo of a logo, business card, flyer, or office for a private-practice therapist website. Return ONLY JSON: {"palette": [up to 5 dominant brand colours as #rrggbb], "tone": "one short phrase describing the visual mood", "facts": {"phone": "", "email": "", "address": "", "hours": "", "services": []}, "headlineIdeas": [up to 3 headline ideas, each under 80 characters]}. Only include facts that are clearly legible in the image; leave fields empty otherwise. Never invent contact details.' },
          { role: 'user', content: [
            { type: 'text', text: 'Analyze this image for website styling and legible facts.' },
            { type: 'image_url', image_url: { url: image } },
          ] },
        ],
      }),
    });
    if (!res.ok) {
      console.error('website-photo-analyze LLM error', res.status);
      return NextResponse.json({ error: 'Could not analyze that image. Please try another.' }, { status: 502 });
    }
    const data = await res.json();
    let parsed: any = {};
    try { parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}'); } catch { parsed = {}; }
    return NextResponse.json({ analysis: sanitize(parsed) });
  } catch (error) {
    console.error('website-photo-analyze error:', error);
    return NextResponse.json({ error: 'Could not analyze that image.' }, { status: 500 });
  }
}
