import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// The 21 original "active" Daily Moves templates. These drive the member
// experience (up to 3 shown per day). Transcribed verbatim from scripts/seed.ts.
// Seeded ACTIVE (isActive: true) both on create and update so the member feed
// is never empty.
const moveTemplates: Array<{
  category: string; title: string; description: string; actionType: string;
  points: number; difficulty: string; duration: string; proOnly: boolean; sortOrder: number;
}> = [
  { category: 'Referral Building', title: 'Research 3 local therapists', description: 'Use Market Intel or Google to find therapists in your area. Save their name, phone, and specialty to your pipeline.', actionType: 'referral_research', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 1 },
  { category: 'Referral Building', title: 'Send an introduction email or letter', description: 'Use a template from the Library to reach out to a potential referral partner. Personalize with their name and specialty.', actionType: 'intro_email', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false, sortOrder: 2 },
  { category: 'Referral Building', title: 'Follow up with a warm contact', description: 'Check your pipeline for contacts in "Contacted" stage. Send a brief follow-up email or make a quick call.', actionType: 'follow_up', points: 15, difficulty: 'medium', duration: '5 min', proOnly: false, sortOrder: 3 },
  { category: 'Referral Building', title: 'Plan an in-person drop-by', description: 'Pick a local practice from your pipeline. Bring business cards and a small treat. Use the drop-by checklist in Templates.', actionType: 'drop_by', points: 20, difficulty: 'medium', duration: '15 min', proOnly: false, sortOrder: 4 },
  { category: 'Content & Visibility', title: 'Rotate Psychology Today ZIP codes', description: 'Use the PT Optimizer to check your ZIP competition and rotate to a new area with fewer competitors.', actionType: 'pt_zip_rotate', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 5 },
  { category: 'Content & Visibility', title: 'Refresh your PT profile text', description: 'Update your headline, bio, or insurance list on Psychology Today. Even small changes boost algorithm visibility.', actionType: 'pt_refresh', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 6 },
  { category: 'Content & Visibility', title: 'Post in a community group', description: 'Share a helpful tip or respond to a question in a local Facebook, LinkedIn, or Meetup group. Use the Post Composer.', actionType: 'group_post', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 7 },
  { category: 'Content & Visibility', title: 'Update Google Business Profile', description: 'Add a new post, update your hours, or respond to a review on your Google Business Profile.', actionType: 'gbp_update', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 8 },
  { category: 'Bio & Profile Updates', title: 'Generate a new AI bio version', description: 'Use the AI Bio Generator to create a fresh, optimized version for Psychology Today, LinkedIn, or your website.', actionType: 'bio_update', points: 15, difficulty: 'easy', duration: '3 min', proOnly: false, sortOrder: 9 },
  { category: 'Bio & Profile Updates', title: 'Review and update profile keywords', description: 'Add specific condition keywords (e.g., "generalized anxiety disorder" vs just "anxiety") to your profiles.', actionType: 'keyword_update', points: 10, difficulty: 'medium', duration: '5 min', proOnly: false, sortOrder: 10 },
  { category: 'Reviews & Reputation', title: 'Send a review request to a recent patient', description: 'Use the Review Booster to generate a HIPAA-compliant review request link. Text or email it to a patient you saw this week.', actionType: 'review_request', points: 15, difficulty: 'easy', duration: '3 min', proOnly: false, sortOrder: 11 },
  { category: 'Reviews & Reputation', title: 'Respond to an online review', description: 'Reply to a recent Google or Healthgrades review. Keep it brief, professional, and HIPAA-safe — never confirm someone is your patient.', actionType: 'review_respond', points: 10, difficulty: 'medium', duration: '5 min', proOnly: false, sortOrder: 12 },
  { category: 'Reviews & Reputation', title: 'Add a review link to your email signature', description: 'Copy your Google review link and add it to your professional email signature with a simple "Leave a Review" call-to-action.', actionType: 'review_signature', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 13 },
  { category: 'Networking & Relationship', title: 'Send a handwritten thank-you note', description: 'Write a quick thank-you card to a provider who sent you a referral recently. Mention the positive outcome (without PHI).', actionType: 'thank_you_note', points: 20, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 14 },
  { category: 'Networking & Relationship', title: 'Comment on a colleague\'s LinkedIn post', description: 'Find a recent post from a local therapist, PCP, or fellow NP. Leave a thoughtful, non-promotional comment to stay visible.', actionType: 'linkedin_engage', points: 10, difficulty: 'easy', duration: '3 min', proOnly: false, sortOrder: 15 },
  { category: 'Networking & Relationship', title: 'Invite a referral partner to lunch or coffee', description: 'Pick someone from your pipeline in "Active" status and send a casual invite. Face time builds trust faster than any email.', actionType: 'lunch_invite', points: 20, difficulty: 'medium', duration: '5 min', proOnly: false, sortOrder: 16 },
  { category: 'Website & Digital Presence', title: 'Add a blog post or resource to your website', description: 'Publish a short article about a common condition you treat (e.g., "5 Signs You Might Have Adult ADHD"). Use AI content tools for a draft.', actionType: 'blog_post', points: 25, difficulty: 'hard', duration: '20 min', proOnly: true, sortOrder: 17 },
  { category: 'Website & Digital Presence', title: 'Check your website loads in under 3 seconds', description: 'Visit Google PageSpeed Insights, enter your site URL, and check your mobile speed score. Fix any critical issues.', actionType: 'site_speed', points: 10, difficulty: 'medium', duration: '5 min', proOnly: false, sortOrder: 18 },
  { category: 'Website & Digital Presence', title: 'Verify your NAP consistency', description: 'Check that your Name, Address, Phone number are identical on your website, Google Business, Psychology Today, and Healthgrades.', actionType: 'nap_check', points: 10, difficulty: 'easy', duration: '10 min', proOnly: false, sortOrder: 19 },
  { category: 'Community Engagement', title: 'Join a new local Facebook or LinkedIn group', description: 'Use the Community Groups discovery tool to find groups related to mental health, parenting, or wellness in your area. Join one and introduce yourself.', actionType: 'join_group', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, sortOrder: 20 },
  { category: 'Community Engagement', title: 'Share a mental health awareness post', description: 'Create a brief educational post about a topic you specialize in. Share it in 1-2 community groups. Use the Post Composer for help.', actionType: 'awareness_post', points: 15, difficulty: 'medium', duration: '10 min', proOnly: false, sortOrder: 21 },
];

async function main() {
  let created = 0;
  let updated = 0;
  for (const template of moveTemplates) {
    const id = `template_${template.actionType}`;
    const existing = await prisma.moveTemplate.findUnique({ where: { id } });
    await prisma.moveTemplate.upsert({
      where: { id },
      // Force these core moves active so the member feed is never empty.
      update: { ...template, isActive: true },
      create: { id, ...template, isActive: true },
    });
    if (existing) updated++; else created++;
  }
  const total = await prisma.moveTemplate.count();
  const active = await prisma.moveTemplate.count({ where: { isActive: true } });
  console.log(`Core moves seeded. created=${created} updated=${updated}`);
  console.log(`Templates now: total=${total} active=${active}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
