import { ImageResponse } from 'next/og';
import { prisma } from '@/lib/db';
import { parseSiteDocument } from '@/lib/site/schema';
import { ATELIER_PALETTES } from '@/lib/site/atelier';
import type { WebsiteDocument } from '@/lib/visual-builder/types';

export const dynamic = 'force-dynamic';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Practice website preview';

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const settings = await prisma.websiteSettings.findUnique({
    where: { slug },
    select: {
      id: true,
      published: true,
      siteVersion: true,
      publishedSiteDocument: true,
      publishedContent: true,
      user: { select: { name: true, practiceProfile: { select: { practiceName: true, specialties: true, serviceCities: true, states: true } } } },
    },
  });

  let title = 'Psychiatric care';
  let subtitle = '';
  let footer = '';
  let right = '';
  let palette = ATELIER_PALETTES.linen;

  const visual = settings ? await prisma.visualWebsite.findUnique({ where: { id: settings.id }, select: { published: true, publishedAt: true } }) : null;
  if (visual?.publishedAt || visual?.published) {
    // From the new builder: only what is live there. When it is offline, nothing about the practice, and never the older text.
    const live = visual.publishedAt ? (visual.published as unknown as WebsiteDocument | null) : null;
    const home = live?.project?.pages?.find(page => page.id === live.homePage);
    if (home) {
      const name = String(live!.name || '').trim();
      title = ((name && name !== 'My website' ? name : home.seoTitle) || title).slice(0, 90);
      subtitle = String(home.description || '');
    }
  } else if (settings?.published) {
    const doc = settings.siteVersion === 2 ? parseSiteDocument(settings.publishedSiteDocument) : null;
    if (doc) {
      title = doc.meta.practiceName;
      subtitle = doc.meta.narrative;
      const creds: unknown = doc.meta.credentials;
      footer = [doc.meta.providerName, Array.isArray(creds) ? creds.slice(0, 2).join(', ') : String(creds ?? '')].filter(Boolean).join(' · ');
      palette = ATELIER_PALETTES[doc.design.palette] ?? palette;
      right = doc.meta.careModel === 'telehealth' ? `Telehealth · ${doc.meta.telehealthStates.slice(0, 3).join(', ')}` : [doc.meta.city, doc.meta.state].filter(Boolean).join(', ');
    } else {
      const pc: any = settings.publishedContent ?? {};
      const p = settings.user?.practiceProfile;
      title = p?.practiceName || settings.user?.name || title;
      subtitle = String(pc.heroSubtitle || pc.heroTitle || (p?.specialties ?? []).slice(0, 3).join(' · ') || '');
      footer = [p?.serviceCities?.[0], p?.states?.[0]].filter(Boolean).join(', ');
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: palette.bg,
          color: palette.ink,
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 24, color: palette.accent, letterSpacing: 4, textTransform: 'uppercase', fontFamily: 'sans-serif' }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: palette.accent }} />
          Psychiatric mental health care
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: title.length > 28 ? 64 : 84, lineHeight: 1.05, fontWeight: 600, letterSpacing: -2 }}>{title}</div>
          {subtitle ? <div style={{ fontSize: 32, lineHeight: 1.35, color: palette.muted, fontFamily: 'sans-serif', maxWidth: 980 }}>{subtitle.slice(0, 140)}</div> : null}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, color: palette.muted, fontFamily: 'sans-serif', borderTop: `2px solid ${palette.line}`, paddingTop: 28 }}>
          <div>{footer}</div>
          <div style={{ color: palette.accent }}>{right}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
