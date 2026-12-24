// Shared validation + serialization for the Brand Voice admin API. Access tokens never leave the server.
import crypto from 'crypto';
import { z } from 'zod';
import { NextResponse } from 'next/server';
import type { BrandVoiceChannel } from '@prisma/client';
import { appUrl } from '@/lib/jobs/auth';
import { DEFAULT_TEMPLATES, DEFAULT_TONE, mergeTemplates, mergeTone } from './playbook';
import { graphVersion } from './meta';

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const httpsUrl = z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\/[^\s]+\.[^\s]+/i.test(v), 'Enter a full link starting with https://');

export const createAgentSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  practiceName: z.string().trim().max(120).optional().default(''),
});

export const updateAgentSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  practiceName: z.string().trim().max(120).optional(),
  persona: z.string().trim().max(2000).optional(),
  tone: z.record(z.unknown()).optional(),
  templates: z.record(z.unknown()).optional(),
  mode: z.enum(['off', 'draft', 'auto']).optional(),
  voiceApproved: z.boolean().optional(),
  confidenceThreshold: z.number().int().min(0).max(100).optional(),
  maxBotTurns: z.number().int().min(1).max(50).optional(),
  monthlyReplyCap: z.number().int().min(0).max(100000).optional(),
  bookingUrl: httpsUrl.optional(),
  phone: z.string().trim().max(40).optional(),
  discloseFirst: z.boolean().optional(),
  crisisAutoSend: z.boolean().optional(),
  notifyEmail: z.string().trim().max(200).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email').optional(),
  model: z.string().trim().min(1).max(80).optional(),
});

export const createChannelSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('website'), name: z.string().trim().min(1).max(80), allowedOrigins: z.array(z.string()).max(20).optional().default([]) }),
  z.object({
    kind: z.literal('facebook'), name: z.string().trim().min(1).max(80),
    token: z.string().trim().min(20, 'Paste the Page access token'), humanAgentTag: z.boolean().optional().default(false),
  }),
  z.object({
    kind: z.literal('instagram'), name: z.string().trim().min(1).max(80),
    authMode: z.enum(['page', 'instagram']), externalId: z.string().trim().regex(/^\d{5,30}$/, 'Instagram account id is a number').optional(),
    token: z.string().trim().min(20, 'Paste the access token'), humanAgentTag: z.boolean().optional().default(false),
  }),
]);

export const updateChannelSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  allowedOrigins: z.array(z.string()).max(20).optional(),
  humanAgentTag: z.boolean().optional(),
  status: z.enum(['active', 'disabled']).optional(),
  token: z.string().trim().min(20).optional(),
});

/** Keeps only scheme+host(+port) origins, e.g. "https://www.example.com". */
export function cleanOrigins(raw: string[]): string[] {
  const out = new Set<string>();
  for (const value of raw) {
    try {
      const u = new URL(value.trim());
      if (u.protocol === 'https:' || u.protocol === 'http:') out.add(u.origin);
    } catch { /* skip invalid */ }
  }
  return Array.from(out);
}

export const newWidgetKey = () => `bvw_${crypto.randomBytes(18).toString('base64url')}`;

export function serializeChannel(c: BrandVoiceChannel) {
  return {
    id: c.id, kind: c.kind, name: c.name, externalId: c.externalId, authMode: c.authMode, hasToken: Boolean(c.tokenSealed),
    widgetKey: c.widgetKey, allowedOrigins: c.allowedOrigins, humanAgentTag: c.humanAgentTag, status: c.status,
    lastError: c.lastError, lastEventAt: c.lastEventAt, createdAt: c.createdAt,
  };
}

export function setupStatus() {
  const base = appUrl();
  return {
    metaAppSecret: Boolean(process.env.META_APP_SECRET),
    metaVerifyToken: Boolean(process.env.META_VERIFY_TOKEN),
    ai: Boolean(process.env.ABACUSAI_API_KEY),
    emailAlerts: Boolean(process.env.NOTIF_ID_BRAND_VOICE_AGENT_HANDOFF_ALERT),
    webhookUrl: `${base}/api/webhooks/meta`,
    widgetScriptUrl: `${base}/brand-voice-widget-v1.js`,
    appOrigin: base,
    graphVersion: graphVersion(),
    defaults: { tone: DEFAULT_TONE, templates: DEFAULT_TEMPLATES },
  };
}

export function normalizeAgentPatch(data: z.infer<typeof updateAgentSchema>) {
  const { tone, templates, ...rest } = data;
  return {
    ...rest,
    ...(tone ? { tone: { ...mergeTone(tone) } } : {}),
    ...(templates ? { templates: { ...mergeTemplates(templates) } } : {}),
  };
}
