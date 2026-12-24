import { NpsproutClient } from '@/components/admin/npsprout-client';

// Admin-only (protected by app/admin/layout.tsx). No member-facing route exists.
export const dynamic = 'force-dynamic';

export default function NpsproutPage() {
  return <NpsproutClient />;
}
