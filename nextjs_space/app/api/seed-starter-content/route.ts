import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Fire-and-forget endpoint called after onboarding completes.
 * Seeds sample content so the user doesn't land on empty tool pages.
 * All records are marked isSample=true for easy identification & cleanup.
 */
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;

    // Fetch profile info for personalization
    const profile = await prisma.practiceProfile.findUnique({
      where: { userId },
      select: { practiceName: true, specialties: true },
    });

    const practiceName = profile?.practiceName || 'Your Practice';
    const specialty = (profile?.specialties as string[])?.[0] || 'mental health';

    // Check if user already has content (don't re-seed)
    const existingContent = await prisma.generatedContent.findFirst({
      where: { userId, isSample: true },
    });
    if (existingContent) {
      return NextResponse.json({ seeded: false, reason: 'already_seeded' });
    }

    // Seed sample GBP post so it appears in post history
    await prisma.generatedContent.create({
      data: {
        userId,
        platform: 'gbp_post',
        contentType: 'post',
        content: JSON.stringify({
          text: `🌟 At ${practiceName}, we believe everyone deserves access to quality ${specialty} care. Whether you're navigating a life transition or looking for ongoing support, our evidence-based approach meets you where you are.\n\n📞 Accepting new clients — reach out today to schedule a free consultation.\n\n#${specialty.replace(/\s+/g, '')} #mentalhealth #therapy #wellness`,
          category: 'community_connection',
        }),
        keywords: [specialty, 'therapy', 'wellness'],
        specialties: profile?.specialties as string[] || [],
        tone: 'professional',
        isSample: true,
      },
    });

    // Fetch location data for personalized sample contacts
    const profileFull = await prisma.practiceProfile.findUnique({
      where: { userId },
      select: { practiceName: true, specialties: true, zipCode: true, states: true },
    });
    const userCity = (profileFull?.states as string[])?.[0] || '';
    const userSpecialty = (profileFull?.specialties as string[])?.[0] || 'mental health';

    // Seed realistic sample contacts across multiple stages
    await prisma.referralContact.createMany({
      data: [
        {
          userId,
          name: 'Dr. Sarah Chen, LCSW',
          specialty: 'Anxiety & Depression',
          practiceName: `${userCity ? userCity + ' ' : ''}Family Therapy Center`,
          email: '',
          phone: '',
          notes: `Sample contact — therapists specializing in ${userSpecialty} are your #1 referral source. They can\'t prescribe and need medication management partners!`,
          stage: 'to_contact',
          isSample: true,
        },
        {
          userId,
          name: 'Dr. James Rodriguez, PCP',
          specialty: 'Family Medicine',
          practiceName: `${userCity ? userCity + ' ' : ''}Primary Care Associates`,
          email: '',
          phone: '',
          notes: 'Sample contact — PCPs are excellent referral sources. They see patients with anxiety, depression, and ADHD daily but have limited time for mental health management.',
          stage: 'contacted',
          isSample: true,
          lastContactedAt: new Date(),
        },
      ],
    });

    return NextResponse.json({ seeded: true });
  } catch (error) {
    console.error('Seed starter content error:', error);
    return NextResponse.json({ error: 'Failed to seed' }, { status: 500 });
  }
}