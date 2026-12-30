/** The step that means a website change is being written, for the builder's own card. */
export const CHANGING_WEBSITE = 'Changing your website';
/** One short line per step, in the member's words, shown while an agent works. Unknown tools show nothing. */
const STEP_LINES: Record<string, string> = {
  np_get_practice: 'Reading your practice details',
  np_get_website: 'Reading your website',
  np_get_listings: 'Checking your listings',
  np_get_referrals: 'Looking at your referral partners',
  np_create_website: 'Making your website',
  np_change_website: CHANGING_WEBSITE,
  np_edit_website_draft: 'Saving a draft of your website',
  np_check_website: 'Checking your website',
  np_publish_website: 'Listing what would go live',
  np_update_practice_info: 'Updating your practice details',
  np_manage_referral: 'Updating your referral partners',
  np_discover_referrals: 'Looking for new referral partners',
  np_enrich_referrals: 'Finding contact details',
  np_draft_referral_intro: 'Writing the email',
  np_send_outreach: 'Getting the email ready for your OK',
  np_create_followup_sequence: 'Writing the follow-ups',
  np_start_followups: 'Writing the follow-ups',
  np_set_voice: 'Remembering how you want to sound',
  np_read_inbox: 'Reading your inbox',
  np_reply_inbox: 'Writing the reply',
  np_generate_gbp_post: 'Writing the Google post',
  np_generate_content: 'Writing it up',
  np_audit_listings: 'Checking your listings',
  generate_image: 'Making the picture',
  save_web_image: 'Saving the picture',
  web_search: 'Searching the web',
  fetch_webpage: 'Reading a web page',
  read_file: 'Reading your file',
};
export const stepLine = (tool: string): string | null => STEP_LINES[tool] ?? null;
export type StepEvent = { type: 'step'; label: string; agentId?: string };
