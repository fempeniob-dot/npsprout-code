export const dynamic = 'force-dynamic';
import SiteBotClient from '@/components/admin/sitebot/sitebot-client';

/**
 * SiteBot (dashboard + submission digest, bot chat, posts, tasks, clients/listings, skills)
 * now runs natively inside the Admin Hub. Access is gated by the admin layout
 * (admin role + internal allowlist); the APIs live under /api/admin/sitebot/*.
 */
export default function AdminSiteBotPage() {
  return <SiteBotClient />;
}
