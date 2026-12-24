// One-off, idempotent seed for the Daily Moves 25-move starter library.
// Run with: yarn tsx --require dotenv/config scripts/seed-daily-moves.ts
// Additive only (upsert). Does NOT delete or deactivate existing templates.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const starterLibrary: Array<{
  n: number; category: string; title: string; description: string; whyItAppears: string;
  actionType: string; points: number; difficulty: string; duration: string; proOnly: boolean;
}> = [
  { n: 1, category: 'Setup & Practice', title: 'Finish one missing practice detail', description: 'Add the one required practice detail that is still missing so your profile is complete.', whyItAppears: 'Required practice information is incomplete.', actionType: 'practice_detail_fill', points: 10, difficulty: 'easy', duration: '3 min', proOnly: false },
  { n: 2, category: 'Website & Digital Presence', title: 'Pick up your website draft', description: 'Continue the website draft you started. Finish the outstanding item and save it.', whyItAppears: 'An unfinished website draft has stalled.', actionType: 'website_draft_resume', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 3, category: 'Website & Digital Presence', title: 'Give your website a final review', description: 'Your site meets the readiness checks. Give it a final look and publish when you are happy.', whyItAppears: 'An unpublished site meets readiness requirements.', actionType: 'website_final_review', points: 20, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 4, category: 'Listings', title: 'Take the next step on your listing', description: 'A listing needs a response or information from you. Provide what is requested.', whyItAppears: 'A listing explicitly requires member action.', actionType: 'listing_next_step', points: 15, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 5, category: 'Referral Building', title: 'Find one potential referral partner', description: 'Save one real local contact who could become a referral partner.', whyItAppears: 'Setup is complete, capacity remains, and discovery has stalled.', actionType: 'find_referral_partner', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 6, category: 'Referral Building', title: 'Fill in one missing contact detail', description: 'A contact is missing information needed for outreach. Add one supported business detail.', whyItAppears: 'A contact lacks information needed for outreach.', actionType: 'contact_detail_fill', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 7, category: 'Referral Building', title: 'Draft an introduction', description: 'Prepare and save a reviewed introduction for a suitable contact.', whyItAppears: 'A suitable contact has no introduction prepared.', actionType: 'intro_draft', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 8, category: 'Networking & Relationship', title: 'Follow up with a partner', description: 'A follow-up is due. Send it, or confirm an offline touchpoint.', whyItAppears: 'A follow-up is due and nothing already covers it.', actionType: 'partner_follow_up', points: 15, difficulty: 'medium', duration: '5 min', proOnly: false },
  { n: 9, category: 'Networking & Relationship', title: 'Reply to a referral conversation', description: 'A real inbound reply is waiting. Record your response.', whyItAppears: 'A real inbound reply awaits a response.', actionType: 'referral_reply', points: 15, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 10, category: 'Networking & Relationship', title: 'Set your next relationship reminder', description: 'A recent interaction has no next follow-up date. Set one so it does not slip.', whyItAppears: 'A recent interaction has no next follow-up date.', actionType: 'set_followup_reminder', points: 10, difficulty: 'easy', duration: '3 min', proOnly: false },
  { n: 11, category: 'Bio & Profile Updates', title: 'Finish your Brand Kit', description: 'Add the one missing Brand Kit item so your branding is complete.', whyItAppears: 'Branding was started but a required item is missing.', actionType: 'brand_kit_finish', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 12, category: 'Website & Digital Presence', title: 'Review unpublished website changes', description: 'Your published site has unreviewed draft changes. Publish or revert them intentionally.', whyItAppears: 'A published site has unreviewed draft changes.', actionType: 'website_review_changes', points: 10, difficulty: 'medium', duration: '5 min', proOnly: false },
  { n: 13, category: 'Referral Building', title: 'Send your saved introduction', description: 'A reviewed introduction is ready and the recipient is eligible. Send it.', whyItAppears: 'A reviewed introduction remains unsent.', actionType: 'intro_send', points: 15, difficulty: 'easy', duration: '3 min', proOnly: false },
  { n: 14, category: 'Networking & Relationship', title: 'Record your latest partner conversation', description: 'Log the real call, meeting, or visit that still needs recording.', whyItAppears: 'A real conversation still needs logging.', actionType: 'log_conversation', points: 10, difficulty: 'easy', duration: '3 min', proOnly: false },
  { n: 15, category: 'Networking & Relationship', title: 'Thank a partner for a referral', description: 'A recorded referral has no acknowledgment yet. Send a thank-you.', whyItAppears: 'A recorded referral has no acknowledgment yet.', actionType: 'thank_referral', points: 20, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 16, category: 'Website & Digital Presence', title: 'Check your booking link', description: 'Your booking link changed but was not checked. Confirm the destination works.', whyItAppears: 'A booking link was added or changed but not checked.', actionType: 'booking_link_check', points: 10, difficulty: 'easy', duration: '3 min', proOnly: false },
  { n: 17, category: 'Website & Digital Presence', title: 'Fix one website quality issue', description: 'A check found an actionable issue. Resolve it, then re-check to confirm.', whyItAppears: 'A check identified an unresolved issue.', actionType: 'website_fix_issue', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 18, category: 'Website & Digital Presence', title: 'Finish a service description', description: 'A service-page draft is incomplete. Complete it using your actual practice facts.', whyItAppears: 'A service-page draft remains incomplete.', actionType: 'service_description_finish', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 19, category: 'Listings', title: 'Review your newly live listing', description: 'Staff marked a listing live. Confirm it is accurate or report a discrepancy.', whyItAppears: 'A listing is live but has not been reviewed.', actionType: 'listing_review_live', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 20, category: 'Referral Building', title: 'Resolve a bounced email', description: 'A recorded bounce needs review. Correct the address or mark it unusable.', whyItAppears: 'A recorded bounce requires contact review.', actionType: 'resolve_bounce', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 21, category: 'Networking & Relationship', title: 'Review a paused sequence', description: 'A paused sequence has not been revisited. Resume, cancel, or keep it paused with a date.', whyItAppears: 'A paused sequence has not been revisited.', actionType: 'review_paused_sequence', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 22, category: 'Networking & Relationship', title: 'Finish a saved postcard draft', description: 'An unfinished mail draft exists. Review the message and proof, then save.', whyItAppears: 'An unfinished mail draft exists.', actionType: 'postcard_draft_finish', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false },
  { n: 23, category: 'Referral Building', title: 'Review enrichment suggestions', description: 'A lookup returned candidate details. Accept or reject them after reviewing evidence.', whyItAppears: 'A completed lookup has candidate details awaiting a decision.', actionType: 'review_enrichment', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
  { n: 24, category: 'Learning', title: 'Resume a lesson', description: 'You started a lesson but did not finish. Pick up where you left off.', whyItAppears: 'A started lesson has not been finished.', actionType: 'resume_lesson', points: 10, difficulty: 'easy', duration: '10 min', proOnly: false },
  { n: 25, category: 'Growth', title: 'Check what worked this week', description: 'Review your recent recorded activity and pick a supported next action.', whyItAppears: 'Recent recorded activity is available for review.', actionType: 'weekly_review', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false },
];

async function main() {
  let created = 0;
  for (const m of starterLibrary) {
    const id = `starter_${String(m.n).padStart(2, '0')}`;
    const data = {
      category: m.category, title: m.title, description: m.description, whyItAppears: m.whyItAppears,
      actionType: m.actionType, points: m.points, difficulty: m.difficulty, duration: m.duration,
      proOnly: m.proOnly, sortOrder: 100 + m.n,
    };
    await prisma.moveTemplate.upsert({
      where: { id },
      update: data, // never flip isActive on update
      create: { id, ...data, isActive: false },
    });
    created++;
  }
  console.log(`Daily Moves starter library upserted: ${created} templates (seeded inactive on create).`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
