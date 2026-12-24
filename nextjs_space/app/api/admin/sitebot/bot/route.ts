export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { getStats, logActivity } from '@/lib/admin/sitebot/ops';
import { getKnowledgeStatus, runKnowledgeAgent } from '@/lib/admin/sitebot/knowledge-agent';

// Button-driven bot actions (no free-text parsing on the server; the client maps quick actions here).
export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const actor = gate.admin.name || gate.admin.email;
  try {
    const body = await request.json();
    const { action, data } = body ?? {};
    switch (action) {
      case 'create_post': {
        const { title, content, tags, status, scheduledAt } = data ?? {};
        if (!title) return NextResponse.json({ reply: 'Please provide a title for the post.', success: false });
        const post = await prisma.siteBotPost.create({
          data: {
            title: String(title), content: content ?? '', tags: Array.isArray(tags) ? tags : [], status: status ?? 'draft',
            scheduledAt: scheduledAt ? new Date(scheduledAt) : null, publishedAt: status === 'published' ? new Date() : null, createdById: gate.admin.id,
          },
        });
        await logActivity('post_created', `Created post: "${post.title}"`, actor);
        return NextResponse.json({ reply: `Post "${post.title}" created as ${post.status}.`, success: true, post });
      }
      case 'create_task': {
        const { name, frequency, priority, dueDate } = data ?? {};
        if (!name) return NextResponse.json({ reply: 'Please provide a name for the task.', success: false });
        const task = await prisma.siteBotTask.create({
          data: { name: String(name), frequency: frequency ?? 'one-time', priority: priority ?? 'medium', dueDate: dueDate ? new Date(dueDate) : null, createdById: gate.admin.id },
        });
        await logActivity('task_created', `Created task: "${task.name}"`, actor);
        return NextResponse.json({ reply: `Task "${task.name}" created (${task.priority} priority).`, success: true, task });
      }
      case 'list_posts': {
        const posts = await prisma.siteBotPost.findMany({ orderBy: { createdAt: 'desc' }, take: 10 });
        return NextResponse.json({ reply: `Found ${posts.length} post(s).`, success: true, posts });
      }
      case 'list_tasks': {
        const filter = data?.filter ?? 'all';
        const where = filter === 'pending' ? { completed: false } : filter === 'done' ? { completed: true } : {};
        const tasks = await prisma.siteBotTask.findMany({ where, orderBy: { createdAt: 'desc' }, take: 20 });
        return NextResponse.json({ reply: `Found ${tasks.length} task(s).`, success: true, tasks });
      }
      case 'complete_task': {
        const { taskId } = data ?? {};
        if (!taskId) return NextResponse.json({ reply: 'Please specify a task to complete.', success: false });
        const existing = await prisma.siteBotTask.findUnique({ where: { id: String(taskId) } });
        if (!existing) return NextResponse.json({ reply: 'Task not found.', success: false });
        const task = await prisma.siteBotTask.update({ where: { id: existing.id }, data: { completed: true, completedAt: new Date(), streak: existing.completed ? existing.streak : existing.streak + 1 } });
        await logActivity('task_completed', `Completed task: "${task.name}"`, actor);
        return NextResponse.json({ reply: `Task "${task.name}" completed! Streak: ${task.streak}`, success: true, task });
      }
      case 'publish_post': {
        const { postId } = data ?? {};
        if (!postId) return NextResponse.json({ reply: 'Please specify a post to publish.', success: false });
        const existing = await prisma.siteBotPost.findUnique({ where: { id: String(postId) } });
        if (!existing) return NextResponse.json({ reply: 'Post not found.', success: false });
        const post = await prisma.siteBotPost.update({ where: { id: existing.id }, data: { status: 'published', publishedAt: new Date() } });
        await logActivity('post_published', `Published post: "${post.title}"`, actor);
        return NextResponse.json({ reply: `Post "${post.title}" is now published!`, success: true, post });
      }
      case 'get_stats': {
        const s = await getStats();
        return NextResponse.json({ reply: `This week: ${s.postsThisWeek} posts created, ${s.tasksDoneToday} tasks done today, ${s.pendingTasks} pending. ${s.clients} client(s), ${s.activeListings}/${s.listings} listings live.`, success: true, stats: s });
      }
      case 'knowledge_status': {
        const k = await getKnowledgeStatus();
        const ready = k.sources.filter((s) => s.status === 'ready').length;
        return NextResponse.json({
          reply: k.needsRefresh
            ? `App is at v${k.latestVersion}; Ava was last synced to ${k.lastSyncedVersion ? `v${k.lastSyncedVersion}` : 'nothing yet'}. ${ready}/${k.sources.length} knowledge sources ready. Tap "Refresh Knowledge" to update Ava.`
            : `Ava is up to date with v${k.latestVersion}. ${ready}/${k.sources.length} knowledge sources ready${k.state.lastRunAt ? `; last run ${new Date(k.state.lastRunAt).toLocaleString('en-US', { timeZone: 'UTC' })} UTC` : ''}.`,
          success: true,
          knowledge: { latestVersion: k.latestVersion, lastSyncedVersion: k.lastSyncedVersion, needsRefresh: k.needsRefresh, sources: k.sources },
        });
      }
      case 'refresh_knowledge': {
        const o = await runKnowledgeAgent({ trigger: 'bot', actorName: actor, force: true, uploadedById: gate.admin.id });
        const chunks = o.results.reduce((n, r) => n + (r.chunkCount || 0), 0);
        return NextResponse.json({
          reply: o.status === 'ready'
            ? `Done. Ava's knowledge is refreshed for v${o.version}: ${o.results.length} sources, ${chunks} chunks${o.aiUsed ? ', update note written with gpt-5.4-mini' : ', fallback note from release notes'}.`
            : `Knowledge refresh ${o.status} for v${o.version}: ${o.error ?? 'see the Knowledge Agent tab'}.`,
          success: o.status !== 'failed',
          knowledge: o,
        });
      }
      default:
        return NextResponse.json({ reply: 'Use the action buttons below to interact with me!', success: false });
    }
  } catch (err) {
    console.error('[sitebot] bot error:', err);
    return NextResponse.json({ reply: 'Something went wrong. Please try again.', success: false }, { status: 500 });
  }
}
