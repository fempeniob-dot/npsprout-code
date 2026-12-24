export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { CERTIFICATE_PROGRAMS } from '@/lib/certificate-program-data';

// Public endpoint — no auth required
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const cert = await prisma.programCertificate.findUnique({
      where: { shareToken: (await params).token },
      include: { user: { select: { name: true } } },
    });

    if (!cert) return NextResponse.json({ error: 'Program certificate not found' }, { status: 404 });

    const program = CERTIFICATE_PROGRAMS.find(p => p.id === cert.programId);

    return NextResponse.json({
      certificateNumber: cert.certificateNumber,
      holderName: cert.user.name || 'Healthcare Professional',
      programName: cert.programName,
      certificateTitle: cert.certificateTitle,
      badgeTier: cert.badgeTier,
      coursesCompleted: cert.coursesCompleted,
      coursesRequired: cert.coursesRequired,
      totalMinutes: cert.totalMinutes,
      issuedAt: cert.issuedAt,
      expiresAt: cert.expiresAt,
      renewedAt: cert.renewedAt,
      programDescription: program?.description || '',
      valueProposition: program?.valueProposition || '',
      courseNames: program?.courses || [],
      shareableStatement: program?.shareableStatement || '',
    });
  } catch (error) {
    console.error('Error fetching program certificate:', error);
    return NextResponse.json({ error: 'Failed to fetch program certificate' }, { status: 500 });
  }
}
