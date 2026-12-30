/**
 * Route-scoped verification & navigation playbooks for NP Sprout's in-app agent.
 * Replaces hardcoded single-page selectors inside runtime.ts.
 */
import { DESIGN_WORKFLOW } from '@/lib/visual-builder/design-guide';

export interface PagePlaybook {
  prefix: string;
  label: string;
  instructions: string;
}

export const PAGE_PLAYBOOKS: PagePlaybook[] = [
  {
    prefix: '/website-builder',
    label: 'Visual Website Builder',
    instructions:
      `Use the direct builder tools first. Read with read_builder and use only IDs from the latest result, never a guessed ID. Each tool returns only after the change is saved; if it reports an error, read again before retrying. Use only facts from the member or np_get_practice: never invent credentials, reviews, prices, insurance, states or results.
SMALL CHANGE (words, link, photo, one color): read_builder, set_text, set_link, set_photo or set_style, then check_site.
NEW PAGE, REDESIGN OR "MAKE IT BETTER": follow this skill. design_guide opens any guide by number or topic.
${DESIGN_WORKFLOW}
Tools for each step: 1 read_builder, list_photos. 2 to 4 list_designs. 5 and 6 build_page in ONE call with look, practice and all sections; add_page first for a new page. 7 review_page desktop, then phone. 8 set_text, set_photo, move_section, insert_section then remove_item, set_style_direction for style, finish, colors and gradients. Finish with check_site and set_page_seo. A restore point is saved before your first change; undo_last reverses one change. If a direct tool cannot do the job, open the Layers panel, use the "Open" arrows and select the row, then use the Inspector fields; never interact inside embedded preview frames. Verify the saved status with CSS selector .vb-title [role="status"] containing Saved. Never click Publish without member approval.`,
  },
  {
    prefix: '/practice-info',
    label: 'Practice Information',
    instructions:
      'Fill only facts supplied by the member or np_get_practice; leave unknown values TBD. Click Save Draft / Save changes and verify a visible saved confirmation or updated input value before calling finish_task.',
  },
  {
    prefix: '/listings',
    label: 'Directory Listings',
    instructions:
      'Check name, address, phone, and credentials for NAP consistency. Flag mismatches to the member instead of guessing. Verify any updated status badge after saving.',
  },
  {
    prefix: '/referrals/outreach',
    label: 'Referral Outreach',
    instructions:
      'Prepare drafts only — never include patient details and never click Send without explicit member approval.',
  },
  {
    prefix: '/reviews',
    label: 'Reviews & Reputation',
    instructions:
      'Draft HIPAA-safe replies only (never confirm someone is a patient or discuss care details). Never click Post or Send without explicit member approval.',
  },
];

export function getPagePlaybook(pathname: string): PagePlaybook | null {
  const clean = (pathname || '/').replace(/\/$/, '') || '/';
  return (
    PAGE_PLAYBOOKS.find((p) => clean === p.prefix || clean.startsWith(`${p.prefix}/`)) || null
  );
}
