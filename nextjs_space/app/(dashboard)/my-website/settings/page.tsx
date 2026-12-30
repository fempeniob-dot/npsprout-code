import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { GatedPage } from '@/components/gated-page';
import WebsiteSettingsScreen from '@/components/website-builder/settings/settings-screen';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Website settings' };

export default async function WebsiteSettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/');
  return <GatedPage feature="website-builder"><WebsiteSettingsScreen /></GatedPage>;
}
