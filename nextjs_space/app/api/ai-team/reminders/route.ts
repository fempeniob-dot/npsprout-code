export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { reminderAgent, safeReminderHref, type MemberReminder } from '@/lib/ai-team/reminder-ui';
import { memberReminders } from '@/lib/ai-team/reminders';

/** GET /api/ai-team/reminders — at most three open reminders from the member's tasks and progress steps. */
export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  try {
    const raw = await memberReminders(userId);
    const reminders: MemberReminder[] = (Array.isArray(raw) ? raw : [])
      .filter((item): item is MemberReminder => !!item && typeof item.id === 'string' && typeof item.text === 'string' && !item.done)
      .slice(0, 3)
      .map(item => {
        const href = safeReminderHref(item.action?.href);
        return {
          id: item.id,
          agentId: reminderAgent(item.agentId).id,
          text: item.text,
          ...(href && item.action?.label ? { action: { label: item.action.label, href } } : {}),
          done: false,
        };
      });
    return NextResponse.json({ reminders }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[ai-team/reminders]', error);
    return NextResponse.json({ error: 'Could not load reminders' }, { status: 500 });
  }
}
