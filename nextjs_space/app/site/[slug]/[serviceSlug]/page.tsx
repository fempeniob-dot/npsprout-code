import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Legacy route — service pages now live at /practice/[slug]/[serviceSlug].
export default async function LegacyServicePage({ params }: { params: Promise<{ slug: string; serviceSlug: string }> }) {
  redirect(`/practice/${(await params).slug}/${(await params).serviceSlug}`);
}
