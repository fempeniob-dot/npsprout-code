export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import crypto from 'crypto';
import { CERTIFICATE_PROGRAMS } from '@/lib/certificate-program-data';

const TIER_CODES: Record<string, string> = {
  foundation: 'FND',
  specialist: 'SPC',
  mastery: 'MST',
};

/**
 * POST — Issue a program certificate (called when last course in program is completed)
 * Body: { programId: string }
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { programId } = await req.json();
    const program = CERTIFICATE_PROGRAMS.find(p => p.id === programId);
    if (!program) return NextResponse.json({ error: 'Program not found' }, { status: 404 });

    // Check if already has program certificate
    const existing = await prisma.programCertificate.findUnique({
      where: { userId_programId: { userId: session.user.id, programId } },
    });
    if (existing) return NextResponse.json({ programCertificate: existing });

    // Verify all courses completed (via course certificates)
    const userCerts = await prisma.certificate.findMany({
      where: { userId: session.user.id },
      include: { course: { select: { slug: true } } },
    });
    const completedSlugs = new Set(userCerts.map((c: any) => c.course.slug));
    const allDone = program.courses.every(slug => completedSlugs.has(slug));
    if (!allDone) {
      const done = program.courses.filter(s => completedSlugs.has(s)).length;
      return NextResponse.json(
        { error: `Complete all ${program.courses.length} courses first (${done}/${program.courses.length} done)` },
        { status: 400 }
      );
    }

    // Generate certificate
    const tierCode = TIER_CODES[program.badgeTier] || 'GEN';
    const year = new Date().getFullYear();
    const count = (await prisma.programCertificate.count()) + 1;
    const certNumber = `NPMH-PRG-${tierCode}-${year}-${String(count).padStart(5, '0')}`;
    const shareToken = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);

    const programCertificate = await prisma.programCertificate.create({
      data: {
        userId: session.user.id,
        programId: program.id,
        programName: program.name,
        certificateTitle: program.certificateTitle,
        badgeTier: program.badgeTier,
        certificateNumber: certNumber,
        shareToken,
        coursesCompleted: program.courses.length,
        coursesRequired: program.courses.length,
        totalMinutes: program.totalMinutes,
        expiresAt,
      },
    });

    return NextResponse.json({ programCertificate });
  } catch (error) {
    console.error('Error issuing program certificate:', error);
    return NextResponse.json({ error: 'Failed to issue program certificate' }, { status: 500 });
  }
}

/**
 * GET — Fetch all program certificates for the current user
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const certs = await prisma.programCertificate.findMany({
      where: { userId: session.user.id },
      orderBy: { issuedAt: 'desc' },
    });

    return NextResponse.json({ programCertificates: certs });
  } catch (error) {
    console.error('Error fetching program certificates:', error);
    return NextResponse.json({ error: 'Failed to fetch program certificates' }, { status: 500 });
  }
}
