export const dynamic = 'force-dynamic';

import { siteUrl } from '@/lib/site-url';
import { prisma } from '@/lib/db';
import { Metadata } from 'next';

interface Props {
  params: Promise<{ token: string }>;
  children: React.ReactNode;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  try {
    const certificate = await prisma.certificate.findUnique({
      where: { shareToken: token },
      include: {
        user: { select: { name: true } },
        course: { select: { title: true, certificateTitle: true, description: true } },
      },
    });

    if (!certificate) {
      return {
        title: 'Certificate Not Found | NP Marketing Academy',
      };
    }

    const name = certificate.user.name || 'Healthcare Professional';
    const courseTitle = certificate.course.certificateTitle;
    const title = `${name} — ${courseTitle} | NP Marketing Academy`;
    const description = `${name} earned this certificate by completing "${courseTitle}" through NP Marketing Academy — free marketing courses built for PMHNPs. Get certified too!`;
    const baseUrl = siteUrl();
    const ogImageUrl = `${baseUrl}/api/certificate/${token}/og`;
    const certUrl = `${baseUrl}/certificate/${token}`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: certUrl,
        siteName: 'NP Marketing Academy',
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            alt: `Certificate: ${courseTitle} — ${name}`,
          },
        ],
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImageUrl],
      },
    };
  } catch {
    return {
      title: 'Certificate | NP Marketing Academy',
    };
  }
}

export default function CertificateLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
