export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { logAdminAction } from '@/lib/admin/audit';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    let triggers = await prisma.behavioralTrigger.findMany({ orderBy: { priority: 'desc' } });

    // Seed defaults if empty
    if (triggers.length === 0) {
      const defaults = [
        {
          name: 'Contact Limit Reached',
          description: 'User hits 15 contact limit on free plan — send upgrade nudge',
          condition: { metric: 'referral_contacts', operator: 'gte', threshold: 15, planFilter: 'free' },
          action: { type: 'email', template: 'upgrade_nudge', channel: 'notification' },
          priority: 10,
          cooldownDays: 14,
        },
        {
          name: 'Power Learner',
          description: 'User completes 3 courses in 7 days — celebrate + offer Pro trial',
          condition: { metric: 'courses_completed_7d', operator: 'gte', threshold: 3 },
          action: { type: 'email', template: 'power_user_celebration', channel: 'notification' },
          priority: 8,
          cooldownDays: 30,
        },
        {
          name: 'Health Score Drop',
          description: 'Health score drops below 40 — auto-enqueue re-engagement',
          condition: { metric: 'health_score', operator: 'lt', threshold: 40 },
          action: { type: 'reengagement', template: 'auto_reengage', channel: 'email' },
          priority: 9,
          cooldownDays: 7,
        },
        {
          name: 'Bio Without Website',
          description: 'User generates 5+ bios but no website — nudge to Website Builder',
          condition: { metric: 'bios_without_website', operator: 'gte', threshold: 5 },
          action: { type: 'in_app', template: 'website_builder_nudge', channel: 'notification' },
          priority: 5,
          cooldownDays: 14,
        },
        {
          name: 'First Referral Success',
          description: 'First referral moves to Referring stage — celebration email',
          condition: { metric: 'first_referring_contact', operator: 'eq', threshold: 1 },
          action: { type: 'email', template: 'referral_celebration', channel: 'notification' },
          priority: 7,
          cooldownDays: 999,
        },
        {
          name: 'Unused Unlocked Feature',
          description: 'User unlocked a feature via course but hasn\'t used it in 7 days',
          condition: { metric: 'unlocked_unused_7d', operator: 'gte', threshold: 1 },
          action: { type: 'email', template: 'did_you_know', channel: 'notification' },
          priority: 4,
          cooldownDays: 14,
        },
      ];
      for (const d of defaults) {
        await prisma.behavioralTrigger.create({ data: d as any });
      }
      triggers = await prisma.behavioralTrigger.findMany({ orderBy: { priority: 'desc' } });
    }

    return NextResponse.json({ triggers });
  } catch (error) {
    console.error('Admin triggers error:', error);
    return NextResponse.json({ error: 'Failed to fetch triggers' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { name, description, condition, action, priority, cooldownDays } = await req.json();
    if (!name || !condition || !action) {
      return NextResponse.json({ error: 'name, condition, action required' }, { status: 400 });
    }

    const trigger = await prisma.behavioralTrigger.create({
      data: {
        name,
        description: description || '',
        condition: condition as any,
        action: action as any,
        priority: priority || 0,
        cooldownDays: cooldownDays || 7,
      },
    });
    await logAdminAction({ id: admin.id, email: admin.email, name: admin.name }, { action: 'trigger.create', targetType: 'trigger', targetId: trigger.id, summary: `Created trigger "${trigger.name}"`, meta: { condition, action, priority: trigger.priority, cooldownDays: trigger.cooldownDays } });

    return NextResponse.json({ success: true, trigger });
  } catch (error) {
    console.error('Admin create trigger error:', error);
    return NextResponse.json({ error: 'Failed to create trigger' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id, enabled, name, description, condition, action, priority, cooldownDays } = await req.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const data: any = {};
    if (typeof enabled === 'boolean') data.enabled = enabled;
    if (name) data.name = name;
    if (description !== undefined) data.description = description;
    if (condition) data.condition = condition;
    if (action) data.action = action;
    if (typeof priority === 'number') data.priority = priority;
    if (typeof cooldownDays === 'number') data.cooldownDays = cooldownDays;

    const before = await prisma.behavioralTrigger.findUnique({ where: { id }, select: { name: true, enabled: true } });
    const trigger = await prisma.behavioralTrigger.update({ where: { id }, data });
    const onlyToggle = Object.keys(data).length === 1 && typeof data.enabled === 'boolean';
    await logAdminAction({ id: admin.id, email: admin.email, name: admin.name }, {
      action: 'trigger.update', targetType: 'trigger', targetId: id,
      summary: onlyToggle ? `${data.enabled ? 'Enabled' : 'Disabled'} trigger "${trigger.name}"` : `Edited trigger "${trigger.name}"`,
      meta: { changed: Object.keys(data), before, after: data },
    });
    return NextResponse.json({ success: true, trigger });
  } catch (error) {
    console.error('Admin update trigger error:', error);
    return NextResponse.json({ error: 'Failed to update trigger' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!admin || (admin.role !== 'admin' || !isInternalEmail(admin.email))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const removed = await prisma.behavioralTrigger.delete({ where: { id } });
    await logAdminAction({ id: admin.id, email: admin.email, name: admin.name }, { action: 'trigger.delete', targetType: 'trigger', targetId: id, summary: `Deleted trigger "${removed.name}"`, meta: { name: removed.name, condition: removed.condition, action: removed.action } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Admin delete trigger error:', error);
    return NextResponse.json({ error: 'Failed to delete trigger' }, { status: 500 });
  }
}
