import { prisma } from '@/lib/db';

/**
 * Partner score = what a referral source has actually done for the practice.
 * Referrals received weigh most, replies next, then outreach touches (capped at
 * seven, the "seven touches" rule) so a heavily-emailed cold lead never outranks
 * someone who has sent patients.
 */
export interface PartnerScore {
  contactId: string;
  name: string;
  practiceName: string | null;
  stage: string;
  referrals: number;
  replies: number;
  touches: number;
  score: number;
  lastReferralAt: string | null;
}

const TOUCH_TYPES = new Set(['email', 'phone_call', 'coffee_meeting', 'drop_by', 'card_sent', 'text_message', 'lunch']);
const MAILED = ['submitted', 'processing', 'mailed', 'delivered', 'sent'];

export function partnerScoreValue(referrals: number, replies: number, touches: number): number {
  return referrals * 10 + replies * 3 + Math.min(touches, 7);
}

export async function scorePartners(userId: string): Promise<PartnerScore[]> {
  const contacts = await prisma.referralContact.findMany({
    where: { userId, isSample: false },
    select: {
      id: true,
      name: true,
      practiceName: true,
      stage: true,
      repliedAt: true,
      activities: { select: { type: true, createdAt: true } },
      outreachEmails: { where: { isTest: false }, select: { sentAt: true, repliedAt: true } },
      mailCampaigns: { where: { status: { in: MAILED } }, select: { id: true } },
    },
  });

  return contacts
    .map((c) => {
      const referralActs = c.activities.filter((a) => a.type === 'referral_received');
      const emailReplies = c.outreachEmails.filter((e) => e.repliedAt).length;
      const replies = Math.max(emailReplies, c.repliedAt ? 1 : 0);
      const touches =
        c.activities.filter((a) => TOUCH_TYPES.has(a.type)).length +
        c.outreachEmails.filter((e) => e.sentAt).length +
        c.mailCampaigns.length;
      const lastReferral = referralActs.reduce<Date | null>((m, a) => (!m || a.createdAt > m ? a.createdAt : m), null);
      return {
        contactId: c.id,
        name: c.name,
        practiceName: c.practiceName,
        stage: c.stage,
        referrals: referralActs.length,
        replies,
        touches,
        score: partnerScoreValue(referralActs.length, replies, touches),
        lastReferralAt: lastReferral ? lastReferral.toISOString() : null,
      };
    })
    .sort((a, b) => b.score - a.score || b.referrals - a.referrals);
}
