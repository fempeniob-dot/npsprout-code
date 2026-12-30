import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import WebsiteBuilder from '@/components/website-builder/website-builder';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your website' };

/** The one website builder, the same in Agent mode and Manual mode. */
export default async function MyWebsitePage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');
  const firstName = ((session.user.name as string | undefined) || '').trim().split(/\s+/)[0] || '';
  return <GatedPage feature="website-builder"><WebsiteBuilder userId={session.user.id} firstName={firstName} /></GatedPage>;
}
