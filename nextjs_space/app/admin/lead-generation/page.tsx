export const dynamic = 'force-dynamic';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import LeadGenerationClient from '@/components/admin/lead-generation-client';

export default async function LeadGenerationPage() {
  const gate = await requireAdmin();
  if (gate.response) redirect('/dashboard');
  return <LeadGenerationClient />;
}
