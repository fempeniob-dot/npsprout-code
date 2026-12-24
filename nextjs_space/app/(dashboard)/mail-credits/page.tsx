export const dynamic = 'force-dynamic';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { MailCreditWallet } from '@/components/mail-credit-wallet';
export default async function MailCreditsPage({ searchParams }: { searchParams: Promise<{ purchase?: string; cancelled?: string }> }) {
  if (!(await auth())?.user?.id) redirect('/?getstarted=1');
  const query = await searchParams;
  return <div className="mx-auto max-w-6xl"><MailCreditWallet purchaseId={query.purchase} cancelled={query.cancelled === '1'} /></div>;
}
