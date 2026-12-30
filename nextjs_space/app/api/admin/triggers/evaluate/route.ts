export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Behavioral Trigger Evaluation Engine
// Called by scheduled task or manually by admin to evaluate trigger rules against all users
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const authToken = body?.authToken;
    if (authToken !== process.env.ABACUSAI_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const triggers = await prisma.behavioralTrigger.findMany({
      where: { enabled: true },
      orderBy: { priority: 'desc' },
    });

    if (triggers.length === 0) {
      return NextResponse.json({ success: true, message: 'No active triggers', fired: 0 });
    }

    const users = await prisma.user.findMany({
      select: { id: true, email: true, name: true, plan: true, onboardingStage: true, createdAt: true, lastActiveAt: true },
    });

    const results: Array<{ userId: string; trigger: string; fired: boolean; reason?: string }> = [];
    const now = new Date();

    for (const user of users) {
      for (const trigger of triggers) {
        try {
          // Check cooldown (per-trigger global cooldown)
          if (trigger.lastFiredAt) {
            const cooldownMs = (trigger.cooldownDays || 7) * 24 * 60 * 60 * 1000;
            if (now.getTime() - new Date(trigger.lastFiredAt).getTime() < cooldownMs) {
              continue; // Still in cooldown
            }
          }

          // Check per-user cooldown via ActionLog metadata
          const recentFiring = await prisma.actionLog.findFirst({
            where: {
              userId: user.id,
              actionType: `trigger_${trigger.id}`,
              createdAt: {
                gte: new Date(now.getTime() - (trigger.cooldownDays || 7) * 24 * 60 * 60 * 1000),
              },
            },
          });
          if (recentFiring) continue;

          const condition = trigger.condition as any;
          const action = trigger.action as any;
          let metricValue: number | null = null;

          // Evaluate condition based on metric type
          switch (condition?.metric) {
            case 'referral_contacts': {
              if (condition.planFilter && user.plan !== condition.planFilter) break;
              metricValue = await prisma.referralContact.count({ where: { userId: user.id } });
              break;
            }
            case 'courses_completed_7d': {
              const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
              metricValue = await prisma.userCourseProgress.count({
                where: { userId: user.id, completedAt: { not: null, gte: sevenDaysAgo } },
              });
              break;
            }
            case 'health_score': {
              // Calculate a simple health score based on recent activity
              const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
              const recentActions = await prisma.actionLog.count({
                where: { userId: user.id, completed: true, createdAt: { gte: thirtyDaysAgo } },
              });
              const contacts = await prisma.referralContact.count({ where: { userId: user.id } });
              const lessons = await prisma.userLessonProgress.count({ where: { userId: user.id, completed: true } });
              // Score: 0-100 based on activity, contacts, and learning
              metricValue = Math.min(100, Math.round(
                (Math.min(recentActions, 30) / 30) * 40 +
                (Math.min(contacts, 10) / 10) * 30 +
                (Math.min(lessons, 10) / 10) * 30
              ));
              break;
            }
            case 'bios_without_website': {
              const bioCount = await prisma.generatedContent.count({
                where: { userId: user.id, contentType: 'bio' },
              });
              const hasWebsite = await prisma.websiteSettings.findUnique({
                where: { userId: user.id },
              });
              metricValue = hasWebsite ? 0 : bioCount;
              break;
            }
            case 'first_referring_contact': {
              metricValue = await prisma.referralContact.count({
                where: { userId: user.id, stage: 'referring' },
              });
              break;
            }
            case 'unlocked_unused_7d': {
              // Check for completed courses whose feature hasn't been used recently
              const completedCourses = await prisma.userCourseProgress.count({
                where: { userId: user.id, completedAt: { not: null } },
              });
              const sevenDaysAgo2 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
              const recentToolUse = await prisma.actionLog.count({
                where: { userId: user.id, createdAt: { gte: sevenDaysAgo2 } },
              });
              metricValue = completedCourses > 0 && recentToolUse === 0 ? completedCourses : 0;
              break;
            }
            case 'days_inactive': {
              if (user.lastActiveAt) {
                metricValue = Math.floor((now.getTime() - new Date(user.lastActiveAt).getTime()) / (1000 * 60 * 60 * 24));
              } else {
                metricValue = Math.floor((now.getTime() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24));
              }
              break;
            }
            case 'streak_broken': {
              // Check if user had a streak >= 3 and now has 0 recent activity
              const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
              const recentActivity = await prisma.actionLog.count({
                where: { userId: user.id, completed: true, createdAt: { gte: twoDaysAgo } },
              });
              const hadStreak = await prisma.userMilestone.findFirst({
                where: { userId: user.id, milestone: { startsWith: 'streak_' } },
              });
              metricValue = hadStreak && recentActivity === 0 ? 1 : 0;
              break;
            }
            default:
              continue;
          }

          if (metricValue === null) continue;

          // Compare against threshold
          const threshold = condition.threshold ?? 0;
          let conditionMet = false;
          switch (condition.operator) {
            case 'gte': conditionMet = metricValue >= threshold; break;
            case 'gt': conditionMet = metricValue > threshold; break;
            case 'lte': conditionMet = metricValue <= threshold; break;
            case 'lt': conditionMet = metricValue < threshold; break;
            case 'eq': conditionMet = metricValue === threshold; break;
            default: conditionMet = metricValue >= threshold;
          }

          if (!conditionMet) continue;

          // Fire the trigger action
          console.log(`[Trigger Engine] Firing "${trigger.name}" for user ${user.email} (metric=${metricValue})`);

          // Log the firing to prevent re-firing during cooldown
          await prisma.actionLog.create({
            data: {
              userId: user.id,
              actionType: `trigger_${trigger.id}`,
              category: 'system',
              title: `Trigger: ${trigger.name}`,
              description: `Condition met: ${condition.metric} ${condition.operator} ${threshold} (actual: ${metricValue})`,
              completed: true,
              completedAt: now,
              points: 0,
              metadata: { triggerId: trigger.id, metricValue, action: action.type } as any,
            },
          });

          // Update trigger stats
          await prisma.behavioralTrigger.update({
            where: { id: trigger.id },
            data: {
              firedCount: { increment: 1 },
              lastFiredAt: now,
            },
          });

          // Execute action based on type
          if (action.type === 'email' && user.email) {
            try {
              const appUrl = process.env.NEXTAUTH_URL || '';
              const emailSubject = getEmailSubject(trigger.name, action.template);
              const emailBody = getEmailBody(trigger.name, action.template, user.name || 'there', appUrl);

              await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  deployment_token: process.env.ABACUSAI_API_KEY,
                  app_id: process.env.WEB_APP_ID,
                  notification_id: process.env.NOTIF_ID_GROWTH_TRIGGER_EMAIL,
                  subject: emailSubject,
                  body: emailBody,
                  is_html: true,
                  recipient_email: user.email,
                  sender_email: `noreply@${appUrl ? new URL(appUrl).hostname : 'mail.abacusai.app'}`,
                  sender_alias: 'NP Sprout',
                }),
              });
            } catch (emailErr) {
              console.error(`[Trigger Engine] Email send failed for ${user.email}:`, emailErr);
            }
          }

          results.push({ userId: user.id, trigger: trigger.name, fired: true });
        } catch (triggerErr) {
          console.error(`[Trigger Engine] Error evaluating trigger ${trigger.name} for user ${user.id}:`, triggerErr);
          results.push({ userId: user.id, trigger: trigger.name, fired: false, reason: String(triggerErr) });
        }
      }
    }

    return NextResponse.json({
      success: true,
      evaluated: users.length * triggers.length,
      fired: results.filter(r => r.fired).length,
      results,
    });
  } catch (error: any) {
    console.error('[Trigger Engine] Fatal error:', error);
    return NextResponse.json({ error: 'Trigger evaluation failed', message: error?.message }, { status: 500 });
  }
}

function getEmailSubject(triggerName: string, template: string): string {
  const subjects: Record<string, string> = {
    upgrade_nudge: 'You\'re growing fast — unlock more with Pro',
    power_user_celebration: '🎉 You\'re a Power Learner!',
    auto_reengage: 'We miss you — your practice growth is waiting',
    website_builder_nudge: 'Ready for a website? You\'ve got the content.',
    referral_celebration: '🌟 Your first referral is active!',
    did_you_know: 'Did you know? You unlocked a new feature',
  };
  return subjects[template] || `Action needed: ${triggerName}`;
}

function getEmailBody(triggerName: string, template: string, firstName: string, appUrl: string): string {
  const name = firstName.split(' ')[0];
  const bodies: Record<string, string> = {
    upgrade_nudge: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #074469;">You're hitting the ceiling, ${name}!</h2>
        <p>You've added a solid network of contacts — that's real momentum. Upgrading to Pro unlocks unlimited contacts, AI-powered outreach sequences, and advanced analytics.</p>
        <a href="${appUrl}/settings" style="display:inline-block;background:#074469;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">Explore Pro →</a>
      </div>`,
    power_user_celebration: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #059669;">🌟 Wow, ${name}!</h2>
        <p>Completing 3 courses in a week puts you in the top tier of practice builders. You're clearly serious about growth — keep the momentum going!</p>
        <a href="${appUrl}/learning" style="display:inline-block;background:#059669;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">Continue Learning →</a>
      </div>`,
    auto_reengage: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #074469;">Hi ${name}, we noticed you've been away</h2>
        <p>Your referral contacts and progress are still here waiting. Even 5 minutes on one marketing move can restart your momentum.</p>
        <a href="${appUrl}/dashboard" style="display:inline-block;background:#074469;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">Open Daily Moves →</a>
      </div>`,
    website_builder_nudge: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #23864f;">Your bios are ready — time for a website?</h2>
        <p>${name}, you've created multiple practice bios. Why not turn them into a professional website? Open My Website: Webster makes the first draft and you decide when it goes live.</p>
        <a href="${appUrl}/my-website" style="display:inline-block;background:#23864f;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">Build My Website →</a>
      </div>`,
    referral_celebration: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #059669;">🎉 Your first referral is live!</h2>
        <p>Congratulations, ${name}! A contact has moved to the "Referring" stage. This is a huge milestone — you've built a real referral relationship.</p>
        <a href="${appUrl}/referrals" style="display:inline-block;background:#059669;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">View Referrals →</a>
      </div>`,
    did_you_know: `
      <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto;">
        <h2 style="color: #074469;">You unlocked something new!</h2>
        <p>${name}, you completed a course that unlocked a new tool — but we noticed you haven't tried it yet. Give it a spin and see how it can help your practice.</p>
        <a href="${appUrl}/dashboard" style="display:inline-block;background:#074469;color:#fff;padding:10px 24px;border-radius:6px;text-decoration:none;margin-top:12px;">Explore Now →</a>
      </div>`,
  };
  return bodies[template] || `<div style="font-family: -apple-system, sans-serif;"><h2>Hey ${name},</h2><p>${triggerName}</p><a href="${appUrl}/dashboard">Open Dashboard →</a></div>`;
}
