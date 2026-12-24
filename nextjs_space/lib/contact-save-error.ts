'use client';

import { toast } from 'sonner';

/**
 * One place for "could not save this contact" messages. A 403 means the plan
 * contact limit was reached — say so plainly and point at the plan page
 * instead of a bare "Failed to add".
 */
export function showContactSaveError(
  res: Pick<Response, 'status'>,
  body: { error?: string } | null | undefined,
  fallback = 'Could not add this contact.',
): void {
  const message = body?.error || fallback;
  if (res.status === 403) {
    toast.error(message, {
      duration: 8000,
      action: {
        label: 'See plans',
        onClick: () => {
          window.location.assign('/settings?tab=subscription');
        },
      },
    });
    return;
  }
  toast.error(message);
}
