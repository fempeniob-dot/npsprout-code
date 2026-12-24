export const dynamic = 'force-dynamic';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AdminSupportClient } from '@/components/admin/support/admin-support-client';

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  // The Knowledge base moved to its own Admin Hub section.
  if ((await searchParams).tab === 'kb') redirect('/admin/knowledge');
  return (
    <Suspense fallback={null}>
      <AdminSupportClient />
    </Suspense>
  );
}
