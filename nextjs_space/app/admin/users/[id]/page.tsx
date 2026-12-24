export const dynamic = 'force-dynamic';
import { redirect } from 'next/navigation';

// The user detail now opens as a drawer on the People page. Old links keep working via this redirect.
// To restore the standalone page: render <AdminUserDetailClient userId={id} /> from '@/components/admin/user-detail-client'.
export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/people?tab=health&user=${encodeURIComponent(id)}`);
}
