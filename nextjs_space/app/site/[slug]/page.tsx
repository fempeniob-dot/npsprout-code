import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Legacy route — public sites now live at /practice/[slug].
// Keep this redirect so any previously shared /site/... links continue to work.
export default async function LegacySitePage({ params }: { params: Promise<{ slug: string }> }) {
  redirect(`/practice/${(await params).slug}`);
}
