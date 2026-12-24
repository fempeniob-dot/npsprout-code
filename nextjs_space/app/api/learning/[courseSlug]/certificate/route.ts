export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import crypto from 'crypto';

const COURSE_CODES: Record<string, string> = {
  'referral-relationships': 'REF',
  'getting-reviews': 'REV',
  'psychology-today': 'PTY',
  'community-groups': 'CMG',
  'building-your-brand': 'BRD',
  'practice-website': 'WEB',
  'analytics-for-clinicians': 'ANA',
  'telehealth-marketing': 'TEL',
  'insurance-credentialing': 'INS',
  'patient-experience': 'PEX',
};

export async function POST(_req: Request, { params }: { params: Promise<{ courseSlug: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const course = await prisma.course.findUnique({ where: { slug: (await params).courseSlug } });
    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    // Check if already has certificate
    const existing = await prisma.certificate.findFirst({
      where: { userId: session.user.id, courseId: course.id },
    });
    if (existing) {
      return NextResponse.json({ certificate: existing });
    }

    // Verify all lessons completed
    const allLessons = await prisma.lesson.findMany({
      where: { courseId: course.id },
      select: { id: true },
    });
    const completedCount = await prisma.userLessonProgress.count({
      where: {
        userId: session.user.id,
        lessonId: { in: allLessons.map((l: any) => l.id) },
        completed: true,
      },
    });

    if (completedCount < allLessons.length) {
      return NextResponse.json(
        { error: `Complete all ${allLessons.length} lessons first (${completedCount}/${allLessons.length} done)` },
        { status: 400 }
      );
    }

    // Generate certificate
    const code = COURSE_CODES[(await params).courseSlug] || 'GEN';
    const year = new Date().getFullYear();
    const count = await prisma.certificate.count() + 1;
    const certNumber = `NPMH-${code}-${year}-${String(count).padStart(5, '0')}`;
    const shareToken = crypto.randomBytes(16).toString('hex');

    const certificate = await prisma.certificate.create({
      data: {
        userId: session.user.id,
        courseId: course.id,
        certificateNumber: certNumber,
        shareToken,
      },
    });

    await recordEvent(session.user.id, ACTIVATION_EVENTS.CERTIFICATE_EARNED, { courseSlug: course.slug, certificateNumber: certNumber });

    // Award points for certificate
    await prisma.actionLog.create({
      data: {
        userId: session.user.id,
        actionType: 'certificate_earned',
        category: 'Learning',
        title: `Certificate: ${course.title}`,
        description: `Earned certificate ${certNumber}`,
        metadata: { courseSlug: course.slug, certificateNumber: certNumber },
        completed: true,
        completedAt: new Date(),
        points: 100,
      },
    });

    // Check if this certificate completion finishes any programs
    const completedProgramIds: string[] = [];
    try {
      const { CERTIFICATE_PROGRAMS } = await import('@/lib/certificate-program-data');
      const allUserCerts = await prisma.certificate.findMany({
        where: { userId: session.user.id },
        include: { course: { select: { slug: true } } },
      });
      const completedSlugs = new Set(allUserCerts.map((c: any) => c.course.slug));

      for (const program of CERTIFICATE_PROGRAMS) {
        const allDone = program.courses.every(slug => completedSlugs.has(slug));
        if (allDone) {
          // Record program completion milestone
          await prisma.userMilestone.upsert({
            where: { userId_milestone: { userId: session.user.id, milestone: `program_complete_${program.id}` } },
            update: {},
            create: {
              userId: session.user.id,
              milestone: `program_complete_${program.id}`,
              metadata: { programName: program.name, tier: program.badgeTier, certificateTitle: program.certificateTitle },
            },
          });
          // Award bonus points for program completion
          await prisma.actionLog.create({
            data: {
              userId: session.user.id,
              actionType: 'program_certificate_earned',
              category: 'Learning',
              title: `Program Complete: ${program.name}`,
              description: `Earned ${program.certificateTitle} (${program.badgeTier} tier)`,
              metadata: { programId: program.id, tier: program.badgeTier },
              completed: true,
              completedAt: new Date(),
              points: program.badgeTier === 'mastery' ? 500 : program.badgeTier === 'specialist' ? 200 : 150,
            },
          });

          // Auto-issue program certificate
          const existingProgramCert = await prisma.programCertificate.findUnique({
            where: { userId_programId: { userId: session.user.id, programId: program.id } },
          });
          if (!existingProgramCert) {
            const tierCodes: Record<string, string> = { foundation: 'FND', specialist: 'SPC', mastery: 'MST' };
            const pTierCode = tierCodes[program.badgeTier] || 'GEN';
            const pYear = new Date().getFullYear();
            const pCount = (await prisma.programCertificate.count()) + 1;
            const pCertNumber = `NPMH-PRG-${pTierCode}-${pYear}-${String(pCount).padStart(5, '0')}`;
            const pShareToken = crypto.randomBytes(16).toString('hex');
            const pExpiresAt = new Date();
            pExpiresAt.setFullYear(pExpiresAt.getFullYear() + 1);

            await prisma.programCertificate.create({
              data: {
                userId: session.user.id,
                programId: program.id,
                programName: program.name,
                certificateTitle: program.certificateTitle,
                badgeTier: program.badgeTier,
                certificateNumber: pCertNumber,
                shareToken: pShareToken,
                coursesCompleted: program.courses.length,
                coursesRequired: program.courses.length,
                totalMinutes: program.totalMinutes,
                expiresAt: pExpiresAt,
              },
            });
            completedProgramIds.push(program.id);
          }
        }
      }
    } catch (progError) {
      console.error('Program completion check failed (non-critical):', progError);
    }

    return NextResponse.json({ certificate, completedProgramIds });
  } catch (error) {
    console.error('Error generating certificate:', error);
    return NextResponse.json({ error: 'Failed to generate certificate' }, { status: 500 });
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ courseSlug: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const course = await prisma.course.findUnique({ where: { slug: (await params).courseSlug } });
    if (!course) return NextResponse.json({ error: 'Course not found' }, { status: 404 });

    const certificate = await prisma.certificate.findFirst({
      where: { userId: session.user.id, courseId: course.id },
      include: { user: { select: { name: true } } },
    });
    if (!certificate) return NextResponse.json({ error: 'No certificate found' }, { status: 404 });

    // Generate PDF
    const html = generateCertificateHTML({
      name: certificate.user.name || 'Professional',
      courseTitle: course.certificateTitle,
      certNumber: certificate.certificateNumber,
      date: certificate.completedAt,
    });

    // Step 1: Create PDF request
    const createResponse = await fetch('https://apps.abacus.ai/api/createConvertHtmlToPdfRequest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        html_content: html,
        pdf_options: { format: 'A4', landscape: true, print_background: true },
        base_url: process.env.NEXTAUTH_URL || '',
      }),
    });

    if (!createResponse.ok) {
      return NextResponse.json({ error: 'Failed to start PDF generation' }, { status: 500 });
    }

    const { request_id } = await createResponse.json();
    if (!request_id) return NextResponse.json({ error: 'No request ID' }, { status: 500 });

    // Step 2: Poll for completion
    let attempts = 0;
    while (attempts < 60) {
      await new Promise(r => setTimeout(r, 1500));
      const statusRes = await fetch('https://apps.abacus.ai/api/getConvertHtmlToPdfStatus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id, deployment_token: process.env.ABACUSAI_API_KEY }),
      });
      const statusResult = await statusRes.json();
      if (statusResult?.status === 'SUCCESS' && statusResult?.result?.result) {
        const pdfBuffer = Buffer.from(statusResult.result.result, 'base64');
        return new NextResponse(pdfBuffer, {
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="NP-Marketing-Academy-${certificate.certificateNumber}.pdf"`,
          },
        });
      } else if (statusResult?.status === 'FAILED') {
        return NextResponse.json({ error: 'PDF generation failed' }, { status: 500 });
      }
      attempts++;
    }

    return NextResponse.json({ error: 'PDF generation timed out' }, { status: 500 });
  } catch (error) {
    console.error('Error downloading certificate:', error);
    return NextResponse.json({ error: 'Failed to download certificate' }, { status: 500 });
  }
}

function generateCertificateHTML(data: { name: string; courseTitle: string; certNumber: string; date: Date }) {
  const formattedDate = new Date(data.date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `<!DOCTYPE html>
<html>
<head>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', sans-serif;
      background: white;
      width: 1122px;
      height: 794px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .certificate {
      width: 1062px;
      height: 734px;
      border: 3px solid #074469;
      border-radius: 8px;
      padding: 48px 64px;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .certificate::before {
      content: '';
      position: absolute;
      inset: 6px;
      border: 1px solid #074469;
      border-radius: 4px;
      opacity: 0.3;
    }
    .badge {
      width: 64px;
      height: 64px;
      background: #074469;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    }
    .badge svg { width: 32px; height: 32px; fill: white; }
    .academy { font-size: 13px; letter-spacing: 3px; text-transform: uppercase; color: #074469; margin-bottom: 8px; font-weight: 600; }
    .title { font-family: 'Playfair Display', serif; font-size: 36px; color: #074469; margin-bottom: 4px; }
    .subtitle { font-size: 14px; color: #6b7280; margin-bottom: 32px; }
    .presented { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; margin-bottom: 8px; }
    .name { font-family: 'Playfair Display', serif; font-size: 32px; color: #111827; margin-bottom: 24px; }
    .course-label { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; margin-bottom: 8px; }
    .course-title { font-size: 18px; color: #074469; font-weight: 600; margin-bottom: 32px; max-width: 600px; }
    .footer { display: flex; justify-content: space-between; width: 100%; margin-top: auto; padding-top: 24px; border-top: 1px solid #e5e7eb; }
    .footer-item { text-align: center; }
    .footer-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #9ca3af; margin-bottom: 4px; }
    .footer-value { font-size: 13px; color: #374151; font-weight: 500; }
  </style>
</head>
<body>
  <div class="certificate">
    <div class="badge">
      <svg viewBox="0 0 24 24"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg>
    </div>
    <div class="academy">NP Marketing Academy</div>
    <div class="title">Certificate of Completion</div>
    <div class="subtitle">Professional Development in Healthcare Marketing</div>
    <div class="presented">Presented To</div>
    <div class="name">${data.name}</div>
    <div class="course-label">For Successfully Completing</div>
    <div class="course-title">${data.courseTitle}</div>
    <div class="footer">
      <div class="footer-item">
        <div class="footer-label">Certificate Number</div>
        <div class="footer-value">${data.certNumber}</div>
      </div>
      <div class="footer-item">
        <div class="footer-label">Date of Completion</div>
        <div class="footer-value">${formattedDate}</div>
      </div>
      <div class="footer-item">
        <div class="footer-label">Issued By</div>
        <div class="footer-value">NP Sprout</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
