import { prisma } from '@/lib/db';
import type { AdminUser } from './auth';

export type AuditInput = {
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
  meta?: Record<string, unknown>;
};

/** Record an admin action. Never throws — an audit failure must not break the underlying operation. */
export async function logAdminAction(admin: AdminUser, input: AuditInput) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: admin.id,
        adminEmail: admin.email,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        summary: input.summary,
        meta: input.meta ? JSON.parse(JSON.stringify(input.meta)) : undefined,
      },
    });
  } catch (e) {
    console.error('[admin/audit] failed to write audit log', e);
  }
}

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  'credits.grant': 'granted credits',
  'credits.deduct': 'deducted credits',
  'credits.refund': 'refunded an order',
  'order.update': 'updated a card order',
  'mail.update': 'updated a mail campaign',
  'lead.update': 'updated a concierge lead',
  'user.role': 'changed a user role',
  'user.plan': 'changed a user plan',
  'config.update': 'changed configuration',
  'listing.update': 'updated a listing request',
  'listing.claim': 'claimed a listing request',
  'listing.checklist': 'updated the setup checklist',
  'listing.pause': 'paused/resumed a directory',
  'listing.repair': 'repaired listing requests',
  'listing.auto_assign': 'auto-assigned listing requests',
  'team.create': 'created a team login',
  'team.reset_password': 'reset a team password',
  'team.disable': 'switched off a team login',
  'team.enable': 'switched on a team login',
  'team.rename': 'renamed a team member',
  'team.set_email': 'changed a team member email',
  'team.sign_in_as': 'signed in as a team member',
  'trigger.create': 'created a trigger',
  'trigger.update': 'updated a trigger',
  'trigger.delete': 'deleted a trigger',
  'support.reassign': 'reassigned a support chat',
  'support.close': 'closed a support chat',
  'support.agent_toggle': 'changed who answers support chats',
  'support.settings': 'changed support settings',
  'support.article': 'edited a help article',
};
