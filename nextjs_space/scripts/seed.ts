import { prisma } from '../lib/db';
import bcrypt from 'bcryptjs';
import { ALL_COURSES } from '../lib/learning-content';

async function main() {
  // Explicit requested-account promotion only; preserve credentials and all other fields.
  if (process.env.SEED_REQUESTED_ADMIN_ONLY === '1') {
    const email = 'test@test.com';
    const account = await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { email } });
      const after = await tx.user.update({ where: { id: before.id }, data: { role: 'admin' } });
      for (const key of Object.keys(before) as Array<keyof typeof before>) {
        if (key !== 'role' && key !== 'updatedAt' && JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
          throw new Error('Promotion aborted: an unrelated account field changed.');
        }
      }
      return { id: after.id, email: after.email, role: after.role };
    });
    console.log('Requested administrator role saved:', JSON.stringify(account));
    console.log('Credentials and other account fields preserved. No unrelated seeds ran.');
    return;
  }
  // Explicit isolated mail QA only; never alters existing members or mail settings.
  if (process.env.SEED_MAIL_RECIPIENT_QA_ONLY === '1') {
    const email = process.env.MAIL_RECIPIENT_QA_EMAIL || '';
    const otherEmail = process.env.MAIL_RECIPIENT_QA_OTHER_EMAIL || '';
    const password = process.env.MAIL_RECIPIENT_QA_PASSWORD;
    const allowed = /^mail-recipient-qa-[a-f0-9]+@example\.invalid$/;
    if (!allowed.test(email) || !allowed.test(otherEmail) || email === otherEmail || !password) throw new Error('Isolated mail QA credentials are required.');
    for (const [address, plan] of [[email, 'pro'], [otherEmail, 'free']]) {
      const member = await prisma.user.upsert({
        where: { email: address }, update: {},
        create: { email: address, password: await bcrypt.hash(password, 12), name: 'Mail Recipient QA', plan, role: 'user', onboardingStage: 'completed', cardCredits: 3 },
      });
      await prisma.practiceProfile.upsert({
        where: { userId: member.id }, update: {},
        create: { userId: member.id, practiceName: 'QA Mail Practice', streetAddress: '100 Test Street', serviceCities: ['Portland'], states: ['OR'], officeZip: '97205', zipCode: '97205' },
      });
      for (let i = 0; i < (plan === 'free' ? 15 : 1); i++) {
        await prisma.referralContact.upsert({
          where: { id: `${member.id}-mail-qa-${i}` }, update: {},
          create: { id: `${member.id}-mail-qa-${i}`, userId: member.id, name: plan === 'pro' ? 'QA Existing Practice' : i === 0 ? 'QA Direct Recipient' : `QA Limit Contact ${i}`, address: '200 Test Street', city: 'Portland', state: 'OR', zipCode: '97205', source: 'manual', addressStatus: 'unverified', addressVerifiedAt: new Date() },
        });
      }
    }
    console.log('Isolated mail QA fixtures ready.');
    return;
  }
  // Isolated fixture for the onboarding prefill regression test. Never seed
  // real members or run unrelated data setup in this mode.
  if (process.env.SEED_PREFILL_QA_ONLY === '1') {
    const email = process.env.PREFILL_QA_EMAIL || '';
    const password = process.env.PREFILL_QA_PASSWORD;
    if (!/^prefill-qa-[a-f0-9]+@example\.invalid$/.test(email) || !password) throw new Error('Isolated QA credentials are required.');
    await prisma.user.upsert({
      where: { email }, update: {},
      create: { email, password: await bcrypt.hash(password, 12), name: 'Prefill QA Member', firstName: 'Prefill', lastName: 'QA Member', plan: 'free', role: 'user', onboardingStage: 'not_started' },
    });
    console.log('Isolated prefill QA account ready.');
    return;
  }
  // Explicit account-only provisioning; never run unrelated seeds for an access request.
  // Supply the password in the process environment from the secure credential store.
  if (process.env.SEED_SECURITY_ADMIN_ONLY === '1') {
    const password = process.env.SECURITY_ADMIN_PASSWORD;
    if (!password) throw new Error('SECURITY_ADMIN_PASSWORD is required for account-only provisioning.');
    const access = {
      password: await bcrypt.hash(password, 12),
      role: 'admin', plan: 'pro', onboardingStage: 'completed', supportAgent: true,
    };
    const account = await prisma.user.upsert({
      where: { email: 'security@npcollaborator.com' },
      update: access,
      create: { email: 'security@npcollaborator.com', name: 'Security Admin', signupSource: 'admin', ...access },
      select: { email: true, role: true, plan: true, onboardingStage: true, supportAgent: true },
    });
    console.log('Requested administrator provisioned:', JSON.stringify(account));
    return;
  }
  console.log('Seeding database...');

  // Seed test user
  const hashedPassword = await bcrypt.hash('johndoe123', 12);
  await prisma.user.upsert({
    where: { email: 'john@doe.com' },
    update: { role: 'admin' },
    create: {
      email: 'john@doe.com',
      name: 'Dr. John Doe',
      firstName: 'John',
      lastName: 'Doe',
      password: hashedPassword,
      role: 'admin',
      plan: 'pro',
      userType: 'solo',
      onboardingStage: 'completed',
    },
  });

  // Seed move templates
  const moveTemplates: Array<{
    category: string; title: string; description: string; actionType: string;
    points: number; difficulty: string; duration: string; proOnly: boolean; sortOrder: number;
    whyItAppears?: string; isActive?: boolean;
  }> = [
    {
      category: 'Referral Building',
      title: 'Research 3 local therapists',
      description: 'Use Market Intel or Google to find therapists in your area. Save their name, phone, and specialty to your pipeline.',
      actionType: 'referral_research',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 1,
    },
    {
      category: 'Referral Building',
      title: 'Send an introduction email or letter',
      description: 'Use a template from the Library to reach out to a potential referral partner. Personalize with their name and specialty.',
      actionType: 'intro_email',
      points: 15,
      difficulty: 'medium',
      duration: '10 min',
      proOnly: false,
      sortOrder: 2,
    },
    {
      category: 'Referral Building',
      title: 'Follow up with a warm contact',
      description: 'Check your pipeline for contacts in "Contacted" stage. Send a brief follow-up email or make a quick call.',
      actionType: 'follow_up',
      points: 15,
      difficulty: 'medium',
      duration: '5 min',
      proOnly: false,
      sortOrder: 3,
    },
    {
      category: 'Referral Building',
      title: 'Plan an in-person drop-by',
      description: 'Pick a local practice from your pipeline. Bring business cards and a small treat. Use the drop-by checklist in Templates.',
      actionType: 'drop_by',
      points: 20,
      difficulty: 'medium',
      duration: '15 min',
      proOnly: false,
      sortOrder: 4,
    },
    {
      category: 'Content & Visibility',
      title: 'Rotate Psychology Today ZIP codes',
      description: 'Use the PT Optimizer to check your ZIP competition and rotate to a new area with fewer competitors.',
      actionType: 'pt_zip_rotate',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 5,
    },
    {
      category: 'Content & Visibility',
      title: 'Refresh your PT profile text',
      description: 'Update your headline, bio, or insurance list on Psychology Today. Even small changes boost algorithm visibility.',
      actionType: 'pt_refresh',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 6,
    },
    {
      category: 'Content & Visibility',
      title: 'Post in a community group',
      description: 'Share a helpful tip or respond to a question in a local Facebook, LinkedIn, or Meetup group. Use the Post Composer.',
      actionType: 'group_post',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 7,
    },
    {
      category: 'Content & Visibility',
      title: 'Update Google Business Profile',
      description: 'Add a new post, update your hours, or respond to a review on your Google Business Profile.',
      actionType: 'gbp_update',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 8,
    },
    {
      category: 'Bio & Profile Updates',
      title: 'Generate a new AI bio version',
      description: 'Use the AI Bio Generator to create a fresh, optimized version for Psychology Today, LinkedIn, or your website.',
      actionType: 'bio_update',
      points: 15,
      difficulty: 'easy',
      duration: '3 min',
      proOnly: false,
      sortOrder: 9,
    },
    {
      category: 'Bio & Profile Updates',
      title: 'Review and update profile keywords',
      description: 'Add specific condition keywords (e.g., "generalized anxiety disorder" vs just "anxiety") to your profiles.',
      actionType: 'keyword_update',
      points: 10,
      difficulty: 'medium',
      duration: '5 min',
      proOnly: false,
      sortOrder: 10,
    },
    // --- NEW: Reviews & Reputation ---
    {
      category: 'Reviews & Reputation',
      title: 'Send a review request to a recent patient',
      description: 'Use the Review Booster to generate a HIPAA-compliant review request link. Text or email it to a patient you saw this week.',
      actionType: 'review_request',
      points: 15,
      difficulty: 'easy',
      duration: '3 min',
      proOnly: false,
      sortOrder: 11,
    },
    {
      category: 'Reviews & Reputation',
      title: 'Respond to an online review',
      description: 'Reply to a recent Google or Healthgrades review. Keep it brief, professional, and HIPAA-safe — never confirm someone is your patient.',
      actionType: 'review_respond',
      points: 10,
      difficulty: 'medium',
      duration: '5 min',
      proOnly: false,
      sortOrder: 12,
    },
    {
      category: 'Reviews & Reputation',
      title: 'Add a review link to your email signature',
      description: 'Copy your Google review link and add it to your professional email signature with a simple "Leave a Review" call-to-action.',
      actionType: 'review_signature',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 13,
    },
    // --- NEW: Networking & Relationship ---
    {
      category: 'Networking & Relationship',
      title: 'Send a handwritten thank-you note',
      description: 'Write a quick thank-you card to a provider who sent you a referral recently. Mention the positive outcome (without PHI).',
      actionType: 'thank_you_note',
      points: 20,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 14,
    },
    {
      category: 'Networking & Relationship',
      title: 'Comment on a colleague\'s LinkedIn post',
      description: 'Find a recent post from a local therapist, PCP, or fellow NP. Leave a thoughtful, non-promotional comment to stay visible.',
      actionType: 'linkedin_engage',
      points: 10,
      difficulty: 'easy',
      duration: '3 min',
      proOnly: false,
      sortOrder: 15,
    },
    {
      category: 'Networking & Relationship',
      title: 'Invite a referral partner to lunch or coffee',
      description: 'Pick someone from your pipeline in "Active" status and send a casual invite. Face time builds trust faster than any email.',
      actionType: 'lunch_invite',
      points: 20,
      difficulty: 'medium',
      duration: '5 min',
      proOnly: false,
      sortOrder: 16,
    },
    // --- NEW: Website & Digital Presence ---
    {
      category: 'Website & Digital Presence',
      title: 'Add a blog post or resource to your website',
      description: 'Publish a short article about a common condition you treat (e.g., "5 Signs You Might Have Adult ADHD"). Use AI content tools for a draft.',
      actionType: 'blog_post',
      points: 25,
      difficulty: 'hard',
      duration: '20 min',
      proOnly: true,
      sortOrder: 17,
    },
    {
      category: 'Website & Digital Presence',
      title: 'Check your website loads in under 3 seconds',
      description: 'Visit Google PageSpeed Insights, enter your site URL, and check your mobile speed score. Fix any critical issues.',
      actionType: 'site_speed',
      points: 10,
      difficulty: 'medium',
      duration: '5 min',
      proOnly: false,
      sortOrder: 18,
    },
    {
      category: 'Website & Digital Presence',
      title: 'Verify your NAP consistency',
      description: 'Check that your Name, Address, Phone number are identical on your website, Google Business, Psychology Today, and Healthgrades.',
      actionType: 'nap_check',
      points: 10,
      difficulty: 'easy',
      duration: '10 min',
      proOnly: false,
      sortOrder: 19,
    },
    // --- NEW: Community Engagement ---
    {
      category: 'Community Engagement',
      title: 'Join a new local Facebook or LinkedIn group',
      description: 'Use the Community Groups discovery tool to find groups related to mental health, parenting, or wellness in your area. Join one and introduce yourself.',
      actionType: 'join_group',
      points: 10,
      difficulty: 'easy',
      duration: '5 min',
      proOnly: false,
      sortOrder: 20,
    },
    {
      category: 'Community Engagement',
      title: 'Share a mental health awareness post',
      description: 'Create a brief educational post about a topic you specialize in. Share it in 1-2 community groups. Use the Post Composer for help.',
      actionType: 'awareness_post',
      points: 15,
      difficulty: 'medium',
      duration: '10 min',
      proOnly: false,
      sortOrder: 21,
    },
  ];

  for (const template of moveTemplates) {
    const { isActive, ...rest } = template;
    await prisma.moveTemplate.upsert({
      where: { id: `template_${template.actionType}` },
      // Preserve admin edits to isActive on existing rows: only set isActive on create.
      update: rest,
      create: {
        id: `template_${template.actionType}`,
        ...rest,
        isActive: isActive ?? true,
      },
    });
  }

  // --- 25-move conditional starter library (NP Sprout Daily Moves revised plan) ---
  // These are personalized "pick up where you left off" moves driven by recorded activity.
  // Their completion signals are not all reliably tracked yet, so they are seeded as an
  // editable library but kept INACTIVE until reliable tracking exists (admin can enable).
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

  for (const m of starterLibrary) {
    const id = `starter_${String(m.n).padStart(2, '0')}`;
    const data = {
      category: m.category, title: m.title, description: m.description, whyItAppears: m.whyItAppears,
      actionType: m.actionType, points: m.points, difficulty: m.difficulty, duration: m.duration,
      proOnly: m.proOnly, sortOrder: 100 + m.n,
    };
    await prisma.moveTemplate.upsert({
      where: { id },
      // Do not flip isActive on update — respect whatever the admin set.
      update: data,
      create: { id, ...data, isActive: false },
    });
  }

  // Seed system templates (outreach, email, letter, phone)
  const systemTemplates: Array<{
    id: string; name: string; category: string; type: string;
    subject?: string; content: string; variables: string[]; isSystem: boolean;
  }> = [
    {
      id: 'tpl_intro_email',
      name: 'Referral Introduction Email',
      category: 'email',
      type: 'outreach',
      subject: 'Connecting to Collaborate on Patient Care',
      content: 'Dear {{contactName}},\n\nMy name is {{userName}}, and I am a board-certified Psychiatric Mental Health Nurse Practitioner (PMHNP-BC) practicing in {{city}}. I specialize in {{specialties}}.\n\nI\'m reaching out because I believe our practices could benefit from a referral relationship. Many of your patients may need psychiatric evaluation or medication management, and I would love to be a trusted resource for your practice.\n\nI offer {{services}} and accept {{insurances}}.\n\nWould you be open to a brief call or coffee to discuss how we might collaborate?\n\nWarm regards,\n{{userName}}\n{{practiceName}}',
      variables: ['contactName', 'userName', 'city', 'specialties', 'services', 'insurances', 'practiceName'],
      isSystem: true,
    },
    {
      id: 'tpl_follow_up',
      name: 'Follow-Up Email',
      category: 'email',
      type: 'outreach',
      subject: 'Following Up - Referral Partnership',
      content: 'Dear {{contactName}},\n\nI wanted to follow up on my previous email about establishing a referral partnership between our practices.\n\nAs a reminder, I specialize in {{specialties}} and am currently accepting new patients. I\'d love to discuss how we can work together to provide comprehensive care for our shared community.\n\nPlease let me know if you\'d be interested in connecting.\n\nBest regards,\n{{userName}}',
      variables: ['contactName', 'userName', 'specialties'],
      isSystem: true,
    },
    {
      id: 'tpl_thank_you_referral',
      name: 'Referral Thank-You Letter',
      category: 'letter',
      type: 'outreach',
      subject: 'Thank You for the Referral',
      content: 'Dear {{contactName}},\n\nThank you so much for referring {{patientFirstName}} to my practice. I appreciate your confidence in my work and want you to know that I am committed to providing excellent care.\n\nI will keep you updated on the treatment plan as appropriate and with patient consent. Please don\'t hesitate to reach out if you have questions about any of your patients\' psychiatric needs.\n\nGratefully,\n{{userName}}\n{{practiceName}}',
      variables: ['contactName', 'patientFirstName', 'userName', 'practiceName'],
      isSystem: true,
    },
    {
      id: 'tpl_holiday_checkin',
      name: 'Holiday Check-In Email',
      category: 'email',
      type: 'outreach',
      subject: 'Happy Holidays from {{practiceName}}',
      content: 'Dear {{contactName}},\n\nAs the holiday season approaches, I wanted to reach out and wish you and your team a wonderful holiday.\n\nThis past year, I\'ve been grateful for our professional relationship and the opportunity to collaborate on patient care. If there\'s anything I can do to support your practice in the new year, please don\'t hesitate to reach out.\n\nWishing you health and happiness,\n{{userName}}\n{{practiceName}}',
      variables: ['contactName', 'userName', 'practiceName'],
      isSystem: true,
    },
    {
      id: 'tpl_lunch_invite',
      name: 'Coffee/Lunch Invitation',
      category: 'email',
      type: 'outreach',
      subject: 'Coffee on Me? Quick Chat About Patient Care',
      content: 'Hi {{contactName}},\n\nI\'d love to grab a quick coffee or lunch to learn more about your practice and discuss how we might work together to better serve our patients.\n\nI\'m flexible on timing — would any day next week work for you? I\'m happy to come to a spot near your office.\n\nLooking forward to connecting,\n{{userName}}\n{{practiceName}}',
      variables: ['contactName', 'userName', 'practiceName'],
      isSystem: true,
    },
    {
      id: 'tpl_phone_script',
      name: 'Phone Introduction Script',
      category: 'script',
      type: 'outreach',
      content: 'Hi, is this {{contactName}}? My name is {{userName}}, I\'m a Psychiatric Mental Health Nurse Practitioner here in {{city}}.\n\nI\'m calling because I\'m building relationships with other providers in the area. Many of my colleagues find it helpful to have a go-to person for psych evaluations and medication management, and I\'d love to be that resource for your practice.\n\nWould you have 5 minutes sometime this week to chat, or would it be easier if I sent over some information by email?\n\nGreat — I really appreciate your time. I\'ll follow up with {{followUpAction}}. Thanks, {{contactName}}!',
      variables: ['contactName', 'userName', 'city', 'followUpAction'],
      isSystem: true,
    },
    {
      id: 'tpl_new_patient_welcome',
      name: 'New Patient Welcome Email',
      category: 'email',
      type: 'patient',
      subject: 'Welcome to {{practiceName}}',
      content: 'Dear {{patientFirstName}},\n\nWelcome to {{practiceName}}! I\'m looking forward to working with you on your mental health journey.\n\nHere are a few things to know before your first appointment:\n\n• Please complete your intake paperwork at least 24 hours before your visit\n• Bring your insurance card and a photo ID\n• Plan for your first session to be about 60 minutes\n• Write down any questions you\'d like to discuss\n\nIf you need to reschedule or have questions before your appointment, please call us at {{phoneNumber}} or reply to this email.\n\nWarm regards,\n{{userName}}',
      variables: ['patientFirstName', 'practiceName', 'userName', 'phoneNumber'],
      isSystem: true,
    },
    {
      id: 'tpl_drop_by_checklist',
      name: 'Drop-By Visit Checklist',
      category: 'checklist',
      type: 'outreach',
      content: '☐ Business cards (bring at least 10)\n☐ One-page practice overview / brochure\n☐ Small treat (cookies, coffee gift card, etc.)\n☐ Know the provider\'s name and specialty\n☐ Prepare your 30-second elevator pitch\n☐ Ask the front desk: "Is {{contactName}} available for a quick hello?"\n☐ If unavailable: "No problem! Could I leave this for them?"\n☐ Leave materials with front desk staff — they are gatekeepers, be warm to them\n☐ Follow up with an email within 24 hours\n☐ Log the visit in your pipeline',
      variables: ['contactName'],
      isSystem: true,
    },
    {
      id: 'tpl_community_intro',
      name: 'Community Group Introduction Post',
      category: 'social',
      type: 'content',
      content: 'Hi everyone! 👋 My name is {{userName}} and I\'m a board-certified Psychiatric Mental Health Nurse Practitioner (PMHNP-BC) here in {{city}}.\n\nI specialize in {{specialties}} and I joined this group to connect with others in our community and share helpful mental health resources.\n\nFeel free to reach out if you ever have questions about mental health topics — I\'m always happy to help point people in the right direction!\n\n#MentalHealth #{{city}} #PMHNP',
      variables: ['userName', 'city', 'specialties'],
      isSystem: true,
    },
    {
      id: 'tpl_review_request',
      name: 'Review Request Message',
      category: 'email',
      type: 'patient',
      subject: 'A Quick Favor — Share Your Experience',
      content: 'Hi {{patientFirstName}},\n\nI hope you\'re doing well! If you\'ve had a positive experience at our practice, I\'d be incredibly grateful if you could take a minute to share a brief review.\n\nIt helps other people in our community find the care they need:\n{{reviewLink}}\n\nThank you so much — it truly makes a difference!\n\nWarm regards,\n{{userName}}\n{{practiceName}}',
      variables: ['patientFirstName', 'reviewLink', 'userName', 'practiceName'],
      isSystem: true,
    },
  ];

  for (const tpl of systemTemplates) {
    await prisma.template.upsert({
      where: { id: tpl.id },
      update: { ...tpl, userId: null },
      create: { ...tpl, userId: null },
    });
  }

  // Seed Learning Academy courses, lessons, and quiz questions
  console.log('Seeding learning content...');
  for (const courseData of ALL_COURSES) {
    const course = await prisma.course.upsert({
      where: { slug: courseData.slug },
      update: {
        title: courseData.title,
        description: courseData.description,
        category: courseData.category,
        icon: courseData.icon,
        order: courseData.order,
        estimatedMinutes: courseData.estimatedMinutes,
        certificateTitle: courseData.certificateTitle,
      },
      create: {
        slug: courseData.slug,
        title: courseData.title,
        description: courseData.description,
        category: courseData.category,
        icon: courseData.icon,
        order: courseData.order,
        estimatedMinutes: courseData.estimatedMinutes,
        certificateTitle: courseData.certificateTitle,
      },
    });

    for (let li = 0; li < courseData.lessons.length; li++) {
      const lessonData = courseData.lessons[li];
      const lesson = await prisma.lesson.upsert({
        where: { courseId_slug: { courseId: course.id, slug: lessonData.slug } },
        update: {
          title: lessonData.title,
          order: li + 1,
          content: JSON.stringify(lessonData.content),
          toolSpotlight: lessonData.toolSpotlight || null,
          toolName: lessonData.toolName || null,
          keyTakeaway: lessonData.keyTakeaway,
        },
        create: {
          courseId: course.id,
          slug: lessonData.slug,
          title: lessonData.title,
          order: li + 1,
          content: JSON.stringify(lessonData.content),
          toolSpotlight: lessonData.toolSpotlight || null,
          toolName: lessonData.toolName || null,
          keyTakeaway: lessonData.keyTakeaway,
        },
      });

      // Preserve existing quiz rows; seeding must never delete shared records.
      for (let qi = 0; qi < lessonData.quizQuestions.length; qi++) {
        const q = lessonData.quizQuestions[qi];
        const existing = await prisma.quizQuestion.findFirst({ where: { lessonId: lesson.id, order: qi + 1 }, select: { id: true } });
        const data = {
          lessonId: lesson.id,
          question: q.question,
          options: JSON.stringify(q.options),
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          order: qi + 1,
        };
        await prisma.quizQuestion.upsert({
          where: { id: existing?.id ?? `seed-quiz-${lesson.id}-${qi + 1}` },
          update: data,
          create: { id: `seed-quiz-${lesson.id}-${qi + 1}`, ...data },
        });
      }
    }
    console.log(`  Seeded course: ${courseData.title} (${courseData.lessons.length} lessons)`);
  }

  // ----- Subscriptions & payments -----
  // Intentionally NOT seeded. The admin Subscriptions page must reflect real
  // production records only — rows are created from live Stripe checkout events
  // via the webhook handler. (Previously seeded demo subscriptions were removed.)

  // ── Admin accounts ──────────────────────────────────────────────────
  await prisma.user.upsert({
    where: { email: 'security@npcollaborator.com' },
    update: { role: 'admin' },
    create: { email: 'security@npcollaborator.com', name: 'Security Admin', role: 'admin', plan: 'free' },
  });
  console.log('  Ensured admin: security@npcollaborator.com');

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
