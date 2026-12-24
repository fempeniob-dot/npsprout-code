import { prisma } from '@/lib/db';
import crypto from 'crypto';
import { CERTIFICATE_PROGRAMS } from '@/lib/certificate-program-data';

const TIER_CODES: Record<string, string> = {
  foundation: 'FND',
  specialist: 'SPC',
  mastery: 'MST',
};

export interface IssuedProgram {
  programId: string;
  programName: string;
  certificateTitle: string;
  badgeTier: string;
  certificateNumber: string;
  shareToken: string;
}

/**
 * Issue any program certificates the user has newly qualified for, based on their
 * completed course slugs. Idempotent: skips programs that already have a certificate.
 * Returns the list of certificates issued on THIS call (empty if none).
 *
 * Shared by the manual POST /api/program-certificate route and the automatic
 * issuance path in the lesson-progress route so both stay in lockstep.
 */
export async function issueQualifiedProgramCertificates(
  userId: string,
  completedSlugs: Set<string>
): Promise<IssuedProgram[]> {
  const issued: IssuedProgram[] = [];

  // Programs the user has fully completed by course.
  const qualified = CERTIFICATE_PROGRAMS.filter((p) =>
    p.courses.every((slug) => completedSlugs.has(slug))
  );
  if (qualified.length === 0) return issued;

  // Which of those already have a certificate?
  const existing = await prisma.programCertificate.findMany({
    where: { userId, programId: { in: qualified.map((p) => p.id) } },
    select: { programId: true },
  });
  const haveCert = new Set(existing.map((e) => e.programId));

  for (const program of qualified) {
    if (haveCert.has(program.id)) continue;
    try {
      const tierCode = TIER_CODES[program.badgeTier] || 'GEN';
      const year = new Date().getFullYear();
      const count = (await prisma.programCertificate.count()) + 1;
      const certNumber = `NPMH-PRG-${tierCode}-${year}-${String(count).padStart(5, '0')}`;
      const shareToken = crypto.randomBytes(16).toString('hex');
      const expiresAt = new Date();
      expiresAt.setFullYear(expiresAt.getFullYear() + 1);

      const cert = await prisma.programCertificate.create({
        data: {
          userId,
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
      issued.push({
        programId: program.id,
        programName: program.name,
        certificateTitle: program.certificateTitle,
        badgeTier: program.badgeTier,
        certificateNumber: cert.certificateNumber,
        shareToken: cert.shareToken,
      });
    } catch (e) {
      // A concurrent request may have created it (unique userId_programId) — ignore.
      console.error('Program certificate issuance skipped/failed for', program.id, e);
    }
  }

  return issued;
}
