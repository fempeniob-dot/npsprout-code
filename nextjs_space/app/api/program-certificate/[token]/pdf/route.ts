export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { CERTIFICATE_PROGRAMS } from '@/lib/certificate-program-data';

const TIER_COLORS: Record<string, { primary: string; secondary: string; accent: string; label: string }> = {
  foundation: { primary: '#059669', secondary: '#10b981', accent: '#d1fae5', label: 'Foundation' },
  specialist: { primary: '#2563eb', secondary: '#3b82f6', accent: '#dbeafe', label: 'Specialist' },
  mastery: { primary: '#d97706', secondary: '#f59e0b', accent: '#fef3c7', label: 'Mastery' },
};

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const cert = await prisma.programCertificate.findUnique({
      where: { shareToken: (await params).token },
      include: { user: { select: { name: true } } },
    });

    if (!cert) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (cert.userId !== session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const program = CERTIFICATE_PROGRAMS.find(p => p.id === cert.programId);
    const courseNames = program?.courses || [];

    const html = generateProgramCertHTML({
      name: cert.user.name || 'Healthcare Professional',
      certificateTitle: cert.certificateTitle,
      programName: cert.programName,
      certNumber: cert.certificateNumber,
      date: cert.issuedAt,
      tier: cert.badgeTier,
      coursesCompleted: cert.coursesCompleted,
      totalMinutes: cert.totalMinutes,
      courseNames,
    });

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

    if (!createResponse.ok) return NextResponse.json({ error: 'Failed to start PDF generation' }, { status: 500 });
    const { request_id } = await createResponse.json();
    if (!request_id) return NextResponse.json({ error: 'No request ID' }, { status: 500 });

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
            'Content-Disposition': `attachment; filename="NP-Marketing-Academy-${cert.certificateNumber}.pdf"`,
          },
        });
      } else if (statusResult?.status === 'FAILED') {
        return NextResponse.json({ error: 'PDF generation failed' }, { status: 500 });
      }
      attempts++;
    }

    return NextResponse.json({ error: 'PDF generation timed out' }, { status: 500 });
  } catch (error) {
    console.error('Error downloading program certificate PDF:', error);
    return NextResponse.json({ error: 'Failed to download certificate' }, { status: 500 });
  }
}

interface ProgramCertHTMLData {
  name: string;
  certificateTitle: string;
  programName: string;
  certNumber: string;
  date: Date;
  tier: string;
  coursesCompleted: number;
  totalMinutes: number;
  courseNames: string[];
}

function generateProgramCertHTML(data: ProgramCertHTMLData) {
  const colors = TIER_COLORS[data.tier] || TIER_COLORS.foundation;
  const formattedDate = new Date(data.date).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  // Map slugs to readable names
  const SLUG_NAMES: Record<string, string> = {
    'referral-relationships': 'Referral Relationships',
    'getting-reviews': 'Getting Reviews',
    'psychology-today': 'Psychology Today Optimization',
    'community-groups': 'Community Groups',
    'building-your-brand': 'Building Your Brand',
    'practice-website': 'Practice Website',
    'analytics-for-clinicians': 'Analytics for Clinicians',
    'telehealth-marketing': 'Telehealth Marketing',
    'insurance-credentialing': 'Insurance Credentialing',
    'patient-experience': 'Patient Experience',
  };

  const courseList = data.courseNames
    .map(slug => SLUG_NAMES[slug] || slug)
    .map(name => `<span style="display:inline-block;background:${colors.accent};color:${colors.primary};padding:3px 10px;border-radius:12px;font-size:11px;font-weight:500;margin:2px 3px;">✓ ${name}</span>`)
    .join('');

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
      border: 3px solid ${colors.primary};
      border-radius: 8px;
      padding: 36px 56px;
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
      border: 1px solid ${colors.primary};
      border-radius: 4px;
      opacity: 0.3;
    }
    .tier-badge {
      display: inline-block;
      background: ${colors.accent};
      color: ${colors.primary};
      padding: 4px 16px;
      border-radius: 16px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 3px;
      text-transform: uppercase;
      margin-bottom: 12px;
    }
    .academy { font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: ${colors.primary}; margin-bottom: 6px; font-weight: 600; }
    .title { font-family: 'Playfair Display', serif; font-size: 32px; color: ${colors.primary}; margin-bottom: 4px; }
    .subtitle { font-size: 13px; color: #6b7280; margin-bottom: 20px; }
    .presented { font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; margin-bottom: 6px; }
    .name { font-family: 'Playfair Display', serif; font-size: 30px; color: #111827; margin-bottom: 16px; }
    .credential-label { font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; margin-bottom: 6px; }
    .credential-title { font-size: 18px; color: ${colors.primary}; font-weight: 700; margin-bottom: 12px; }
    .courses-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #9ca3af; margin-bottom: 6px; }
    .courses { display: flex; flex-wrap: wrap; justify-content: center; max-width: 700px; margin-bottom: 16px; }
    .footer { display: flex; justify-content: space-between; width: 100%; margin-top: auto; padding-top: 16px; border-top: 1px solid #e5e7eb; }
    .footer-item { text-align: center; }
    .footer-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #9ca3af; margin-bottom: 3px; }
    .footer-value { font-size: 12px; color: #374151; font-weight: 500; }
  </style>
</head>
<body>
  <div class="certificate">
    <div class="tier-badge">${colors.label} Program</div>
    <div class="academy">NP Marketing Academy</div>
    <div class="title">Program Certificate</div>
    <div class="subtitle">Professional Development in Healthcare Marketing</div>
    <div class="presented">Presented To</div>
    <div class="name">${data.name}</div>
    <div class="credential-label">For Earning the Credential</div>
    <div class="credential-title">${data.certificateTitle}</div>
    <div class="courses-label">Courses Completed (${data.coursesCompleted})</div>
    <div class="courses">${courseList}</div>
    <div class="footer">
      <div class="footer-item">
        <div class="footer-label">Certificate Number</div>
        <div class="footer-value">${data.certNumber}</div>
      </div>
      <div class="footer-item">
        <div class="footer-label">Date Issued</div>
        <div class="footer-value">${formattedDate}</div>
      </div>
      <div class="footer-item">
        <div class="footer-label">Total Hours</div>
        <div class="footer-value">${Math.round(data.totalMinutes / 60 * 10) / 10} hours</div>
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
