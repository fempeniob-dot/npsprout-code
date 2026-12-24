import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Get Found on Google now lives inside Directory Listings ("Premium listings for free").
// Old links keep working: forward to /listings?tab=google with any other params (e.g. ?guide=).
export default async function GetFoundOnGooglePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === 'string') params.set(key, value);
    else if (Array.isArray(value)) value.forEach((v) => params.append(key, v));
  }
  params.set('tab', 'google');
  redirect(`/listings?${params.toString()}`);
}
