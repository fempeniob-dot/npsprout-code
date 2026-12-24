import { prisma } from '@/lib/db';

/**
 * Directory-submission audit trail. Every meaningful transition on a
 * ListingStatus row is recorded here so the ops portal can show an activity
 * feed, a per-request timeline and honest time-to-live metrics.
 *
 * Writes are best-effort: a failed event write must never break the action
 * that triggered it.
 */
export type ListingEventKind =
  | 'requested' // NP asked for help (or intake enrolled them)
  | 'cancelled' // NP withdrew the request
  | 'status' // rep changed status
  | 'assigned' // rep (re)assigned the request
  | 'note' // internal rep note saved
  | 'np_update' // NP-visible progress update saved
  | 'live_url' // live profile URL recorded
  | 'self_live' // NP marked live themselves
  | 'self_start' // NP started self-serve
  | 'reset' // NP reset the directory
  | 'verified' // listing re-checked against the live directory (staff 'Verify now', audit, or drift job)
  | 'override' // staff marked live without a profile URL and left a reason (admin-only)
  | 'drift' // weekly drift check could not find a previously live listing
  | 'copy_regenerated' // staff regenerated the tailored copy for this directory (admin-only)
  | 'account' // staff generated or saved the directory login password (the password itself is never logged)
  | 'handover'; // the directory account (login + password) was securely handed over to the member

export type ListingActorType = 'admin' | 'rep' | 'np' | 'system';

export interface ListingEventInput {
  userId: string;
  publisher: string;
  kind: ListingEventKind;
  actor: string;
  actorType?: ListingActorType;
  fromStatus?: string | null;
  toStatus?: string | null;
  note?: string | null;
}

export async function logListingEvent(input: ListingEventInput): Promise<void> {
  try {
    await prisma.listingEvent.create({
      data: {
        userId: input.userId,
        publisher: input.publisher,
        kind: input.kind,
        actor: input.actor.slice(0, 120),
        actorType: input.actorType || 'admin',
        fromStatus: input.fromStatus ?? null,
        toStatus: input.toStatus ?? null,
        note: input.note ? input.note.slice(0, 2000) : null,
      },
    });
  } catch (e) {
    console.error('[listings] event write failed', e);
  }
}

export async function logListingEvents(inputs: ListingEventInput[]): Promise<void> {
  if (!inputs.length) return;
  try {
    await prisma.listingEvent.createMany({
      data: inputs.map((i) => ({
        userId: i.userId,
        publisher: i.publisher,
        kind: i.kind,
        actor: i.actor.slice(0, 120),
        actorType: i.actorType || 'admin',
        fromStatus: i.fromStatus ?? null,
        toStatus: i.toStatus ?? null,
        note: i.note ? i.note.slice(0, 2000) : null,
      })),
    });
  } catch (e) {
    console.error('[listings] event batch write failed', e);
  }
}
