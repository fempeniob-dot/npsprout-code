/**
 * Route-scoped verification & navigation playbooks for NP Sprout's in-app agent.
 * Replaces hardcoded single-page selectors inside runtime.ts.
 */

export interface PagePlaybook {
  prefix: string;
  label: string;
  instructions: string;
}

export const PAGE_PLAYBOOKS: PagePlaybook[] = [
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
];

export function getPagePlaybook(pathname: string): PagePlaybook | null {
  const clean = (pathname || '/').replace(/\/$/, '') || '/';
  return (
    PAGE_PLAYBOOKS.find((p) => clean === p.prefix || clean.startsWith(`${p.prefix}/`)) || null
  );
}
