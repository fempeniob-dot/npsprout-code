export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { generateIntro, newIntroToken, introToPlainText } from '@/lib/referrals/intro';
import { loadSiteNarrative } from '@/lib/listings/server';
import { atLimit, getPlanLimits } from '@/lib/plan-limits';

/**
 * POST /api/referral-contacts/[id]/intro-draft
 * Grounded introduction (§4.3) for one contact. Mints the contact's tracked intro
 * link (/r/<token>) on first use so a click can close the loop (§4.4).
 */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true, websiteSettings: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const draftsThisMonth = await prisma.contactActivity.count({
      where: { type: 'intro_drafted', createdAt: { gte: monthStart }, contact: { userId: user.id } },
    });
    if (atLimit(user.plan, 'introDraftsPerMonth', draftsThisMonth)) {
      return NextResponse.json({
        error: 'limit_reached',
        message: `You've used this month's ${getPlanLimits(user.plan).introDraftsPerMonth} AI-drafted intros on the ${user.plan} plan. Your allowance resets on the 1st, or ask us about upgrading.`,
      }, { status: 403 });
    }

    let introToken = contact.introToken;
    if (!introToken) {
      introToken = newIntroToken();
      await prisma.referralContact.update({ where: { id: contact.id }, data: { introToken } });
    }
    const appUrl = (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
    const introUrl = `${appUrl}/r/${introToken}`;

    const p = user.practiceProfile;
    const w = user.websiteSettings;
    const narrative = await loadSiteNarrative(user.id);
    const result = await generateIntro(
      {
        senderName: user.name || 'Your psychiatric nurse practitioner',
        credentials: (p?.certifications && p.certifications[0]) || 'PMHNP-BC',
        practiceName: p?.practiceName || '',
        city: p?.serviceCities?.[0] || '',
        state: p?.states?.[0] || '',
        specialties: (p?.topSpecialties?.length ? p.topSpecialties : p?.specialties || []).slice(0, 4),
        insurances: (p?.insurancePanels?.length ? p.insurancePanels : p?.insurances || []).slice(0, 4),
        narrative,
        bookingLink: p?.bookingLink || w?.bookingUrl || '',
        phone: p?.phone || w?.contactPhone || '',
        introUrl,
      },
      {
        name: contact.name,
        practiceName: contact.practiceName,
        specialty: contact.specialty,
        partnerType: contact.practiceType,
        city: contact.city,
      }
    );

    await prisma.contactActivity.create({
      data: {
        contactId: contact.id,
        type: 'intro_drafted',
        description: 'AI introduction drafted',
        metadata: { issues: result.issues, attempts: result.attempts, model: result.model },
      },
    });

    return NextResponse.json({
      subject: result.draft.subject,
      body: result.draft.body,
      signoff: result.draft.signoff,
      message: introToPlainText(result.draft),
      introUrl,
      issues: result.issues,
    });
  } catch (error) {
    console.error('Intro draft error:', error);
    return NextResponse.json({ error: 'Could not draft the introduction right now.' }, { status: 500 });
  }
}
