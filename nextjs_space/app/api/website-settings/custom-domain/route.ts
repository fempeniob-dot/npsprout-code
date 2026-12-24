export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { sendEmail, appUrl } from '@/lib/jobs/auth';
import { DOMAIN_RE, cleanDomain, ensureToken, expectedRecords, newToken, runDomainCheck } from '@/lib/custom-domain/server';

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

const SELECT = {
  id: true, slug: true, customDomain: true, customDomainStatus: true, customDomainRequestedAt: true,
  customDomainToken: true, customDomainCheckedAt: true, customDomainVerifiedAt: true, customDomainCheck: true,
} as const;

async function currentUser() {
  const session = await auth();
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true, email: true, name: true, plan: true, websiteSettings: { select: SELECT } },
  });
}

type Site = NonNullable<Awaited<ReturnType<typeof currentUser>>>['websiteSettings'];

function shape(plan: string | null, s: Site) {
  return {
    plan: plan || 'free',
    eligible: true,
    domain: s?.customDomain ?? null,
    status: s?.customDomainStatus ?? null,
    requestedAt: s?.customDomainRequestedAt ?? null,
    checkedAt: s?.customDomainCheckedAt ?? null,
    verifiedAt: s?.customDomainVerifiedAt ?? null,
    check: s?.customDomainCheck ?? null,
    records: s?.customDomain && s.customDomainToken ? expectedRecords(s.customDomain, s.customDomainToken) : [],
  };
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const s = user.websiteSettings;
  if (s?.customDomain && !s.customDomainToken) {
    s.customDomainToken = await ensureToken(s.id);
  }
  return NextResponse.json(shape(user.plan, s));
}

/** Save a domain and hand the member the two DNS records. */
export async function POST(req: Request) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const site = user.websiteSettings;
    if (!site) return NextResponse.json({ error: 'Create your website first.' }, { status: 400 });
    const body = await req.json().catch(() => ({}));
    const domain = cleanDomain(body?.domain);
    if (!DOMAIN_RE.test(domain)) return NextResponse.json({ error: 'Enter a domain like yourpractice.com' }, { status: 400 });

    const taken = await prisma.websiteSettings.findFirst({ where: { customDomain: domain, NOT: { id: site.id } }, select: { id: true } });
    if (taken) return NextResponse.json({ error: 'That domain is already connected to another practice site.' }, { status: 409 });

    const sameDomain = site.customDomain === domain && site.customDomainToken;
    const updated = await prisma.websiteSettings.update({
      where: { id: site.id },
      data: sameDomain
        ? {}
        : {
            customDomain: domain,
            customDomainStatus: 'requested',
            customDomainRequestedAt: new Date(),
            customDomainToken: newToken(),
            customDomainCheckedAt: null,
            customDomainVerifiedAt: null,
            customDomainCheck: Prisma.DbNull,
          },
      select: SELECT,
    });

    if (!sameDomain) {
      const admins = await prisma.user.findMany({ where: { role: 'admin' }, select: { email: true } });
      const html = `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#181e25"><h2 style="margin:0 0 12px">Custom domain added</h2><p><strong>${escapeHtml(user.name || user.email)}</strong> (${escapeHtml(user.email)}) is connecting <strong>${escapeHtml(domain)}</strong> to their practice site.</p><p>Current site: <a href="${appUrl()}/practice/${site.slug}">${appUrl()}/practice/${escapeHtml(site.slug)}</a></p><p>Records are shown to the member in the app and checked hourly. Once it reads Verified, activate it in Admin → Custom Domains.</p></div>`;
      await Promise.all(
        [...new Set(admins.map((a) => a.email).filter(Boolean))].map((to) =>
          sendEmail({ notificationId: process.env.NOTIF_ID_CUSTOM_DOMAIN_REQUEST, to, subject: `Custom domain added: ${domain}`, html }),
        ),
      ).catch((e) => console.error('[custom-domain] notify', e));
    }
    return NextResponse.json(shape(user.plan, updated));
  } catch (error) {
    console.error('[custom-domain]', error);
    return NextResponse.json({ error: 'Could not save your domain' }, { status: 500 });
  }
}

/** "Check now": probe public DNS and update the status. */
export async function PATCH() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const site = user.websiteSettings;
    if (!site?.customDomain) return NextResponse.json({ error: 'No domain to check' }, { status: 400 });
    await runDomainCheck(site);
    const fresh = await prisma.websiteSettings.findUnique({ where: { id: site.id }, select: SELECT });
    return NextResponse.json(shape(user.plan, fresh));
  } catch (error) {
    console.error('[custom-domain] check', error);
    return NextResponse.json({ error: 'Could not check your records' }, { status: 500 });
  }
}

/** Remove the domain; the site keeps working on the shared address. */
export async function DELETE() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const site = user.websiteSettings;
    if (!site) return NextResponse.json({ error: 'No website' }, { status: 400 });
    const updated = await prisma.websiteSettings.update({
      where: { id: site.id },
      data: { customDomain: null, customDomainStatus: null, customDomainRequestedAt: null, customDomainToken: null, customDomainCheckedAt: null, customDomainVerifiedAt: null, customDomainCheck: Prisma.DbNull },
      select: SELECT,
    });
    return NextResponse.json(shape(user.plan, updated));
  } catch (error) {
    console.error('[custom-domain] remove', error);
    return NextResponse.json({ error: 'Could not remove the domain' }, { status: 500 });
  }
}
