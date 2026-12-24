import { prisma } from '@/lib/db';
import { ensureDefaultSkills } from './skills';

// Shared SiteBot helpers: activity log, dashboard stats and the submission digest.
// The workspace is team-wide: every admin sees the same posts, tasks, clients and listings.

export const LISTING_STATUSES = ['draft', 'pending', 'active', 'needs_update'] as const;
export const POST_STATUSES = ['draft', 'scheduled', 'published'] as const;
export const TASK_FREQUENCIES = ['one-time', 'daily', 'weekly'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;

export async function logActivity(type: string, message: string, actorName?: string | null) {
  try {
    await prisma.siteBotActivity.create({ data: { type, message, actorName: actorName ?? null } });
  } catch (e) {
    console.error('[sitebot] activity log failed', e);
  }
}

export async function getStats() {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const [postsThisWeek, tasksDoneToday, pendingTasks, totalPosts, totalTasks, clients, listings, activeListings] = await Promise.all([
    prisma.siteBotPost.count({ where: { createdAt: { gte: weekStart } } }),
    prisma.siteBotTask.count({ where: { completed: true, completedAt: { gte: todayStart } } }),
    prisma.siteBotTask.count({ where: { completed: false } }),
    prisma.siteBotPost.count(),
    prisma.siteBotTask.count(),
    prisma.siteBotClient.count(),
    prisma.siteBotListing.count(),
    prisma.siteBotListing.count({ where: { status: 'active' } }),
  ]);
  return { postsThisWeek, tasksDoneToday, pendingTasks, totalPosts, totalTasks, clients, listings, activeListings };
}

/** Submission digest: what is ready to submit, what needs an update, and which directories each client is missing. */
export async function buildDigest() {
  await ensureDefaultSkills();
  const [skills, clients, listings] = await Promise.all([
    prisma.siteBotSkill.findMany({ where: { pillar: 'directory', active: true }, select: { name: true } }),
    prisma.siteBotClient.findMany({ select: { id: true, name: true, specialty: true, externalId: true } }),
    prisma.siteBotListing.findMany({
      select: {
        id: true, directory: true, status: true, content: true, clientId: true, generatedAt: true, updatedAt: true,
        client: { select: { name: true, externalId: true } },
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const skillNames = skills.map((s) => s.name);
  const shape = (l: (typeof listings)[number]) => ({
    id: l.id, directory: l.directory, clientName: l.client.name, externalId: l.client.externalId, updatedAt: l.updatedAt,
  });
  const readyToSubmit = listings.filter((l) => l.status === 'draft' && (l.content ?? '').trim().length > 0).map(shape);
  const needsUpdate = listings.filter((l) => l.status === 'needs_update').map(shape);
  const missing = clients
    .map((c) => {
      const have = new Set(listings.filter((l) => l.clientId === c.id).map((l) => l.directory));
      return { clientId: c.id, clientName: c.name, externalId: c.externalId, missingDirectories: skillNames.filter((n) => !have.has(n)) };
    })
    .filter((c) => c.missingDirectories.length > 0);

  return {
    readyToSubmit,
    needsUpdate,
    missing,
    totals: { clients: clients.length, listings: listings.length, active: listings.filter((l) => l.status === 'active').length, skills: skillNames.length },
  };
}
