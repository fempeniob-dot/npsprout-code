import { EmailAccessForm } from '@/components/email-access-form';
import { emailAuthConfigured } from '@/lib/email-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Password-free signup and sign-in', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function EmailAccessPage({ searchParams }: { searchParams: Promise<{ method?: string; connect?: string }> }) {
  const { method, connect } = await searchParams;
  return <main className="min-h-[85vh] bg-slate-50 px-4 py-12 sm:py-16">
    <EmailAccessForm initialMethod={connect === 'microsoft' || method === 'code' ? 'code' : 'link'} available={emailAuthConfigured()} connectMicrosoft={connect === 'microsoft'} />
  </main>;
}
