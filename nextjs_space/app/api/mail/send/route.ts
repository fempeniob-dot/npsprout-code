export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { normalizeMailText } from '@/lib/mail/text';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { validateLetter } from '@/lib/compliance/hipaa';
import {
  HANDWRITE_STATIONERY,
  NOTECARD_SIZE_ID,
  POSTCARD_HANDWRITING,
  hasMailingAddress,
  mailTier,
  postcardDesign,
  postcardSize,
  splitName,
} from '@/lib/postcards';
import { verifyAddress, MAILABLE_STATUSES, type NormalizedAddress } from '@/lib/mail/address';
import {
  HANDWRITE_BASE,
  HANDWRITE_RECIPIENTS_PER_ORDER,
  INTRO_STATIONERY_IDS,
  isMailSandbox,
  keyIsTest,
} from '@/lib/mail/handwrite';
import { mailWalletSummary, MailCreditError } from '@/lib/mail/credit-wallet';
import { deliverCreditMail } from '@/lib/mail/credit-delivery';

/**
 * POST /api/mail/send
 * Send (or preview) handwritten introductions to referral contacts via Handwrite.io.
 *
 * This is the bulk MailCampaign system — NOT the Card Creator (CardOrder).
 *
 * Body: { contactIds: string[], message, tier?: 'smart'|'premium', size: '4x6'|'6x9', designId, handwritingStyleId?,
 *         stationeryId?, templateType?, preview?: boolean }
 *
 * Tiers:
 *  - smart   (default) → Thanks.io postcard, printed handwriting-style font. Credits per size.
 *  - premium           → Handwrite.io note card, written with a real pen, mailed in an envelope. Flat credits.
 *
 * Behaviour:
 *  - Always: auth, validation, HIPAA check, address check, credit check.
 *  - preview=true (key present): asks Thanks.io for PNG proofs, creates nothing, charges nothing.
 *  - Key missing: saves every piece as a `draft` MailCampaign, charges nothing, returns needsSetup.
 *  - Key present: submits the order, records `submitted` campaigns, deducts credits, logs activity.
 */

/** Recently accepted cards are not submitted twice. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const contactIds: string[] = Array.isArray(body.contactIds)
      ? body.contactIds.filter((id: unknown) => typeof id === 'string').slice(0, 100)
      : [];
    const rawMessage: string = typeof body.message === 'string' ? body.message.trim() : '';
    if (body.tier && body.tier !== 'premium') return NextResponse.json({ error: 'Only handwritten introductions are available. Please use the current mail studio.' }, { status: 400 });
    const tier = mailTier('premium');
    const isPremium = tier.id === 'premium';
    const message = isPremium ? normalizeMailText(rawMessage) : rawMessage;
    const size = postcardSize(body.size);
    const design = postcardDesign(body.designId);
    const handwriting =
      POSTCARD_HANDWRITING.find((h) => h.id === Number(body.handwritingStyleId)) ?? POSTCARD_HANDWRITING[0];
    // Premium: Handwrite.io stationery + handwriting ids are strings.
    const stationeryId: string =
      typeof body.stationeryId === 'string' && body.stationeryId.trim()
        ? body.stationeryId.trim()
        : HANDWRITE_STATIONERY[0].id;
    if (isPremium && !INTRO_STATIONERY_IDS.includes(stationeryId)) {
      return NextResponse.json({ error: 'Pick one of the introduction stationery designs.' }, { status: 400 });
    }
    const premiumHandwritingId: string | null =
      typeof body.handwritingStyleId === 'string' && body.handwritingStyleId.trim() && body.handwritingStyleId !== 'default'
        ? body.handwritingStyleId.trim()
        : null;
    const templateType: string = typeof body.templateType === 'string' ? body.templateType : 'introduction';
    const preview = body.preview === true;
    const mailBatchId: string | null = typeof body.mailBatchId === 'string' && body.mailBatchId ? body.mailBatchId : null;

    const maxChars = isPremium ? tier.maxChars : size.maxChars;
    const pieceLabel = isPremium ? tier.label : `${size.label} postcard`;

    if (contactIds.length === 0) {
      return NextResponse.json({ error: 'Choose at least one recipient.' }, { status: 400 });
    }
    if (!message) {
      return NextResponse.json({ error: `Write a short message for your ${tier.noun}.` }, { status: 400 });
    }
    if (message.length > maxChars) {
      return NextResponse.json(
        { error: `Keep the message under ${maxChars} characters for a ${pieceLabel}.` },
        { status: 400 },
      );
    }
    if (!isPremium && !design) {
      return NextResponse.json({ error: 'Pick a postcard design.' }, { status: 400 });
    }

    // HIPAA compliance check — nothing goes out with patient details on it.
    const hipaaResult = validateLetter(message);
    if (!hipaaResult.compliant) {
      return NextResponse.json(
        { error: 'This message needs a HIPAA fix before it can be mailed.', issues: hipaaResult.issues },
        { status: 400 },
      );
    }

    // Explicit final approval is required for every non-preview submission, independent of the UI.
    if (!preview && (body.approved !== true || typeof body.requestKey !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(body.requestKey))) {
      return NextResponse.json({ error: 'Review your mail and tick the approval box before sending.', needsApproval: true }, { status: 400 });
    }

    // Recipients must belong to this user and have a complete mailing address.
    const contacts = await prisma.referralContact.findMany({
      where: { id: { in: contactIds }, userId: user.id },
    });
    let mailable = contacts.filter(hasMailingAddress);
    const skipped = contacts.filter((c) => !hasMailingAddress(c)).map((c) => ({ id: c.id, name: c.name }));
    if (mailable.length === 0) {
      return NextResponse.json(
        { error: 'None of the selected contacts has a complete street address, city, state and ZIP.', skipped },
        { status: 400 },
      );
    }

    // Verify every address before anything is paid for. Undeliverable → blocked with a reason;
    // corrected → we mail the standardized block. Results are stored on the contact.
    const normalizedById = new Map<string, NormalizedAddress>();
    const blocked: { id: string; name: string; reason: string; suggestion: NormalizedAddress | null }[] = [];
    await Promise.all(
      mailable.map(async (c) => {
        const fresh =
          c.addressStatus &&
          c.addressVerifiedAt &&
          Date.now() - c.addressVerifiedAt.getTime() < 30 * 24 * 60 * 60 * 1000 &&
          c.addressStatus !== 'undeliverable';
        const v = fresh
          ? null
          : await verifyAddress({ address: c.address, city: c.city, state: c.state, zipCode: c.zipCode });
        const status = v?.status ?? (c.addressStatus as string);
        const normalized: NormalizedAddress | null =
          v?.normalized ??
          (c.addressSuggestion && typeof c.addressSuggestion === 'object'
            ? (c.addressSuggestion as unknown as NormalizedAddress)
            : { street1: c.address!, city: c.city!, state: (c.state || '').toUpperCase().slice(0, 2), zip: (c.zipCode || '').slice(0, 5) });
        if (v) {
          await prisma.referralContact.update({
            where: { id: c.id },
            data: {
              addressStatus: v.status,
              addressVerifiedAt: new Date(),
              addressSuggestion: (v.suggestion ?? v.normalized ?? undefined) as object | undefined,
            },
          });
        }
        if (!MAILABLE_STATUSES.includes(status as (typeof MAILABLE_STATUSES)[number])) {
          blocked.push({ id: c.id, name: c.name, reason: v?.reason ?? 'Address could not be verified', suggestion: v?.suggestion ?? null });
        } else if (normalized) {
          normalizedById.set(c.id, normalized);
        }
      }),
    );
    mailable = mailable.filter((c) => normalizedById.has(c.id));

    // Idempotency: a card with the same text to the same contact in the last few minutes is a retry.
    const recent = await prisma.mailCampaign.findMany({
      where: {
        userId: user.id,
        contactId: { in: mailable.map((c) => c.id) },
        content: message,
        externalId: { not: null },
        createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
      },
      select: { contactId: true, batchId: true },
    });
    const alreadySent = mailable
      .filter((c) => recent.some((r) => r.contactId === c.id))
      .map((c) => ({ id: c.id, name: c.name, batchId: recent.find((r) => r.contactId === c.id)?.batchId ?? null }));
    mailable = mailable.filter((c) => !recent.some((r) => r.contactId === c.id));

    if (mailable.length === 0) {
      return NextResponse.json(
        {
          error:
            alreadySent.length > 0
              ? 'These cards were already submitted a moment ago — nothing new was sent.'
              : 'Every selected address needs a fix before it can be mailed.',
          skipped,
          blocked,
          alreadySent,
        },
        { status: alreadySent.length > 0 ? 200 : 400 },
      );
    }

    // Return address comes from the practice profile.
    const profile = user.practiceProfile;
    const returnZip = profile?.officeZip || profile?.zipCode || '';
    const returnStreet = [profile?.streetAddress, profile?.suite].filter(Boolean).join(', ');
    const returnCity = profile?.serviceCities?.[0] || '';
    const returnState = profile?.states?.[0] || profile?.licenseStates?.[0] || '';
    if (!returnStreet || !returnCity || !returnState || !returnZip) {
      return NextResponse.json(
        {
          error: 'Add your practice street address, city, state and ZIP in Practice Information first — it prints as the return address.',
          needsProfile: true,
        },
        { status: 400 },
      );
    }
    const senderName =
      user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || profile?.practiceName || 'Provider';

    // Sandbox: AdminConfig.mail_sandbox (default on) or a Handwrite test key. Sandbox cards are
    // submitted through the test environment, saved as status "test" and never charged.
    const sandboxFlag = isPremium ? await isMailSandbox() : false;
    const liveKey = process.env.HANDWRITE_API_KEY;
    const testKey = process.env.HANDWRITE_TEST_API_KEY || (keyIsTest(liveKey) ? liveKey : undefined);
    const premiumKey = sandboxFlag ? testKey : liveKey;
    const sandbox = isPremium && (sandboxFlag || keyIsTest(premiumKey));

    // One credit per piece. Final reservation below re-checks under a wallet lock.
    const wallet = await mailWalletSummary(user.id);
    const includedRemaining = wallet.included;
    let creditsNeeded = sandbox ? 0 : Math.max(0, mailable.length - includedRemaining);

    // Shared row shape for both tiers.
    const storedSize = isPremium ? NOTECARD_SIZE_ID : size.id;
    const storedFront = isPremium ? stationeryId : design!.image;
    const storedHandwriting = isPremium ? premiumHandwritingId ?? 'default' : String(handwriting.id);
    const recipientAddress = (c: { address: string | null; city: string | null; state: string | null; zipCode: string | null }) =>
      `${c.address}, ${c.city}, ${c.state} ${c.zipCode}`;

    const apiKey = isPremium ? premiumKey : process.env.THANKSIO_API_KEY;

    // ---- No provider key yet: save drafts so nothing is lost, charge nothing. ----
    if (!apiKey) {
      if (preview) {
        return NextResponse.json({ needsSetup: true, previews: [] });
      }
      const batchId = `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await prisma.mailCampaign.createMany({
        data: mailable.map((c) => ({
          userId: user.id,
          contactId: c.id,
          provider: tier.provider,
          type: tier.pieceType,
          status: 'draft',
          templateId: templateType,
          content: message,
          recipientName: c.name,
          recipientAddress: recipientAddress(c),
          size: storedSize,
          frontImageUrl: storedFront,
          handwritingStyle: storedHandwriting,
          creditsUsed: 0,
          cost: 0,
          batchId,
        })),
      });
      return NextResponse.json({
        success: true,
        needsSetup: true,
        tier: tier.id,
        batchId,
        saved: mailable.length,
        skipped,
        blocked,
        alreadySent,
        creditsNeeded,
        message: isPremium
          ? 'Handwritten mail is being switched on for your account. Your introductions are saved as drafts — nothing was mailed and no credits were used.'
          : 'Physical mail is still being connected. Your postcards are saved as drafts and no credits were used.',
      });
    }

    // =====================================================================
    // PREMIUM tier — Handwrite.io (real pen & ink note card in an envelope)
    // =====================================================================
    if (isPremium) {
      // Handwriting id: use the one chosen, otherwise the first style the account offers.
      let handwritingId = premiumHandwritingId;
      if (!handwritingId) {
        const hwRes = await fetch(`${HANDWRITE_BASE}/handwriting`, {
          headers: { authorization: apiKey, 'content-type': 'application/json' },
        });
        const hwList: any[] = await hwRes.json().catch(() => []);
        handwritingId = Array.isArray(hwList) && hwList[0]?._id ? String(hwList[0]._id) : null;
        if (!handwritingId) {
          return NextResponse.json(
            { error: 'The real-pen provider did not return any handwriting styles. Please try again shortly.' },
            { status: 502 },
          );
        }
      }

      const sender = splitName(senderName);
      const from = {
        firstName: sender.firstName,
        lastName: sender.lastName,
        company: profile?.practiceName || undefined,
        street1: returnStreet,
        city: returnCity,
        state: returnState.toUpperCase().slice(0, 2),
        zip: returnZip.slice(0, 5),
      };

      // Handwrite.io takes up to 10 recipients per order; send one order per chunk in batch mode.
      const chunks: typeof mailable[] = [];
      for (let i = 0; i < mailable.length; i += HANDWRITE_RECIPIENTS_PER_ORDER) {
        chunks.push(mailable.slice(i, i + HANDWRITE_RECIPIENTS_PER_ORDER));
      }
      const orders = chunks.map((chunk) => ({
        message,
        handwriting: handwritingId,
        card: stationeryId,
        from,
        recipients: chunk.map((c) => {
          const n = splitName(c.name);
          const a = normalizedById.get(c.id)!;
          return {
            firstName: n.firstName,
            lastName: n.lastName,
            company: c.practiceName || undefined,
            street1: a.street1,
            city: a.city,
            state: a.state,
            zip: a.zip,
          };
        }),
      }));

      if (preview) {
        // Handwrite.io has no proof endpoint — return the stationery preview instead.
        const stationery = HANDWRITE_STATIONERY.find((s) => s.id === stationeryId);
        return NextResponse.json({ previews: [], stationery: stationery?.name ?? null, tier: 'premium' });
      }

      const delivery = await deliverCreditMail({
        userId: user.id, apiKey, sandbox,
        requestKey: typeof body.requestKey === 'string' ? body.requestKey : '',
        approvedCredits: body.approvedCredits,
        orders,
        campaigns: mailable.map(c => {
          const a = normalizedById.get(c.id)!;
          return { contactId: c.id, provider: tier.provider, type: tier.pieceType,
            templateId: templateType, content: message, recipientName: c.name,
            recipientAddress: `${a.street1}, ${a.city}, ${a.state} ${a.zip}`,
            size: storedSize, frontImageUrl: stationeryId, handwritingStyle: handwritingId,
            cost: tier.providerCost };
        }),
      });
      const { batchId, orderIds, isTest, newBalance } = delivery;
      creditsNeeded = delivery.creditsNeeded;
      // Mailing is already durable. Ancillary CRM updates must not invite a duplicate retry.
      try {
        await prisma.contactActivity.createMany({ data: mailable.map(c => ({ contactId: c.id, type: 'card_sent',
          description: isTest ? `Handwritten introduction submitted in sandbox for ${c.name} (not mailed)` : `Handwritten introduction submitted for ${c.name}`,
          metadata: { batchId, orderIds, templateType, tier: 'premium', sandbox: isTest } })) });
        await prisma.referralContact.updateMany({ where: { id: { in: mailable.map(c => c.id) } }, data: { lastContactedAt: new Date() } });
      } catch (error) { console.error('[Mail Send] Contact activity update failed', error); }

      await recordEvent(user.id, ACTIVATION_EVENTS.HANDWRITTEN_INTRO_SENT, { count: mailable.length, batchId, tier: 'premium', templateType }).catch(error => console.error('[Mail Send] Analytics update failed', error));
      // A mailed introduction is a first touch: move new leads to Contacted and schedule a follow-up for
      // about a week after the card lands. Sandbox runs mail nothing, so the pipeline stays put.
      let advancedIds: string[] = [];
      if (!isTest) {
        try {
          const ids = mailable.map((c) => c.id);
          const fresh = await prisma.referralContact.findMany({ where: { id: { in: ids }, userId: user.id, stage: 'to_contact' }, select: { id: true } });
          advancedIds = fresh.map((c) => c.id);
          const followUpAt = new Date(Date.now() + 14 * 86400000);
          await prisma.$transaction([
            prisma.referralContact.updateMany({ where: { id: { in: advancedIds } }, data: { stage: 'contacted' } }),
            prisma.referralContact.updateMany({ where: { id: { in: ids }, nextFollowUpAt: null }, data: { nextFollowUpAt: followUpAt } }),
            prisma.contactActivity.createMany({
              data: advancedIds.map((id) => ({ contactId: id, type: 'stage_change', description: 'Stage changed from to_contact to contacted (handwritten introduction mailed)' })),
            }),
          ]);
        } catch (e) {
          console.error('[Mail Send] stage advance failed:', e);
        }
      }
      if (mailBatchId) {
        await prisma.mailBatch.updateMany({
          where: { id: mailBatchId, userId: user.id, status: 'member_approved' },
          data: { status: 'sent', sentAt: new Date(), batchId, creditsEstimate: creditsNeeded },
        });
      }

      return NextResponse.json({
        success: true,
        tier: 'premium',
        batchId,
        externalId: orderIds[0] ?? null,
        sent: mailable.length,
        skipped,
        blocked,
        alreadySent,
        sandbox: isTest,
        advanced: advancedIds.length,
        includedUsed: delivery.included,
        creditsUsed: isTest ? 0 : creditsNeeded,
        credits: newBalance,
        message: isTest
          ? `${mailable.length} introduction${mailable.length === 1 ? '' : 's'} submitted in sandbox mode — nothing is mailed and no credits were used.`
          : `${mailable.length} introduction${mailable.length === 1 ? ' is' : 's are'} being written by hand and will be mailed in an envelope.`,
      });
    }

    return NextResponse.json({ error: 'Only handwritten introductions are supported.' }, { status: 400 });
  } catch (error) {
    console.error('[Mail Send] Order not completed:', error instanceof Error ? error.name : 'Error');
    return NextResponse.json({ error: error instanceof MailCreditError ? error.message : 'Unable to confirm the mail order. Check history before retrying.',
      insufficientCredits: error instanceof MailCreditError && error.status === 402 }, { status: error instanceof MailCreditError ? error.status : 500 });
  }
}
