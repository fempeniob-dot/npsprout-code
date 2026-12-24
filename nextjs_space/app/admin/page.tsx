import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** /admin lands on Listings Ops; the old ops dashboard moved into SiteBot (/admin/sitebot). */
export default function AdminIndexPage() {
  redirect('/admin/listings');
}
