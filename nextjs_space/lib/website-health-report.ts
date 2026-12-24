/**
 * Site health & freshness report (lib). Used by the manual "Health" button
 * (POST /api/website-health-report) and the monthly scheduled task.
 */
import { prisma } from '@/lib/db';
import { websiteChecks } from '@/lib/website-experience';
import { probeEmbed } from '@/lib/website-embed-probe';

const LLM_URL = 'https://apps.abacus.ai/v1/chat/completions';
const MODEL = 'gpt-5.4-mini';

export type HealthFinding = { id: string; severity: 'error' | 'warning' | 'info'; section: string; message: string; fix?: string };

const SECTION_LABEL: Record<string, string> = { hero: 'hero', contact: 'contact section', booking: 'booking link', search: 'search title and description', faq: 'FAQ section', about: 'About section', services: 'services section', testimonials: 'testimonials section' };

function scoreOf(findings: HealthFinding[]): number {
  let score = 100;
  for (const f of findings) score -= f.severity === 'error' ? 15 : f.severity === 'warning' ? 6 : 2;
  return Math.max(0, Math.min(100, score));
}

async function freshnessPass(form: any): Promise<HealthFinding[]> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) return [];
  const copy = {
    heroTitle: form.heroTitle, heroSubtitle: form.heroSubtitle, aboutContent: form.aboutContent,
    servicesContent: form.servicesContent, seoTitle: form.seoTitle, seoDescription: form.seoDescription,
    faqItems: Array.isArray(form.faqItems) ? form.faqItems.slice(0, 8) : [],
  };
  try {
    const res = await fetch(LLM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `You review a therapist's website copy once a month for freshness and clarity. Today is ${new Date().toISOString().slice(0, 10)}. Return ONLY JSON {"findings":[{"section":"hero|about|services|faq|search","message":"one plain sentence a non-technical owner understands","fix":"a short instruction they could give an editing assistant"}]} with at most 4 findings. Flag: dated references (years, seasons, 'new' claims that are likely stale), vague or generic sentences, jargon, duplicated ideas, and anything that reads as a placeholder. If the copy is fine, return an empty list. Never invent facts and never suggest adding credentials, prices, or outcomes.` },
          { role: 'user', content: JSON.stringify(copy) },
        ],
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    let parsed: any = {};
    try { parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}'); } catch { parsed = {}; }
    const list = Array.isArray(parsed?.findings) ? parsed.findings : [];
    return list.slice(0, 4).map((f: any, i: number) => ({
      id: `fresh-${i}`,
      severity: 'info' as const,
      section: typeof f?.section === 'string' ? f.section.slice(0, 20) : 'copy',
      message: typeof f?.message === 'string' ? f.message.slice(0, 240) : '',
      fix: typeof f?.fix === 'string' ? f.fix.slice(0, 200) : undefined,
    })).filter((f: HealthFinding) => f.message);
  } catch {
    return [];
  }
}

export async function runHealthReport(userId: string, source: 'manual' | 'scheduled' = 'manual') {
  const settings = await prisma.websiteSettings.findUnique({ where: { userId } });
  if (!settings) return null;
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { practiceProfile: true } });
  const profile = account?.practiceProfile || {};

  const findings: HealthFinding[] = websiteChecks(settings, profile).map((i: any) => ({
    id: i.id, severity: i.severity === 'error' ? 'error' : 'warning', section: i.section, message: i.message,
    fix: `In the ${SECTION_LABEL[i.section] || i.section}: ${i.message} Show me a fix to review.`,
  }));

  const bookingUrl = (settings as any).bookingUrl || (settings as any).bookingEmbedUrl || (profile as any)?.bookingLink;
  if (typeof bookingUrl === 'string' && /^https?:\/\//.test(bookingUrl)) {
    try {
      const probe = await probeEmbed(bookingUrl);
      if (!probe.ok) {
        findings.push({ id: 'booking-dead', severity: 'error', section: 'booking', message: `Your booking link did not respond (${probe.reason || 'unreachable'}). Patients may be hitting a dead end.`, fix: 'Check my booking link and switch it to a button if it cannot be embedded' });
      } else if ((settings as any).bookingType === 'embed' && !probe.embeddable) {
        findings.push({ id: 'booking-noembed', severity: 'warning', section: 'booking', message: `${probe.providerLabel} no longer allows embedding this page; show it as a button instead.`, fix: 'Switch my booking calendar to a button' });
      }
    } catch { /* probe failures are not findings */ }
  }

  if (settings.published && settings.publishedAt) {
    const days = Math.floor((Date.now() - new Date(settings.publishedAt).getTime()) / 86400000);
    if (days >= 90) findings.push({ id: 'stale-publish', severity: 'info', section: 'site', message: `Your live site was last published ${days} days ago. A small refresh helps search engines and visitors.`, fix: 'Suggest three small updates to keep my site fresh' });
  }

  findings.push(...await freshnessPass(settings));

  const score = scoreOf(findings);
  const report = await prisma.websiteHealthReport.create({
    data: { websiteSettingsId: settings.id, score, findings: findings as any, source },
    select: { id: true, createdAt: true, score: true, findings: true, source: true },
  });
  return report;
}

