export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { completePasswordlessSignup, EMAIL_BROWSER_COOKIE, EmailAuthError, limitEmailAuth } from '@/lib/email-auth';
import { provisionMailboxForUser } from '@/lib/outreach-mailbox/provision';
import { clientIp, isThrottled } from '@/lib/request-throttle';

// Free handwritten-postcard credits granted to every new account on signup.
// The welcome handwritten-mail credit is a separate lifetime entitlement, not purchased balance.
const WELCOME_CARD_CREDITS = 0;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body?.method === 'email-verification') {
      // Public authentication endpoint, but only same-origin browser confirmations may redeem a proof.
      const origin = request.headers.get('origin');
      const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
      let sameOrigin = false;
      try { sameOrigin = !!origin && new URL(origin).host === host; } catch { /* deny malformed origins */ }
      if (!sameOrigin || request.headers.get('sec-fetch-site') === 'cross-site') {
        return NextResponse.json({ error: 'Please confirm from this app.' }, { status: 403 });
      }
      try {
        await limitEmailAuth('verify-ip', request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown', 30, 15 * 60_000);
        const result = await completePasswordlessSignup(body.challengeId, body.proof, request.cookies.get(EMAIL_BROWSER_COOKIE)?.value || '');
        const response = NextResponse.json({ ticket: result.ticket }, { headers: { 'Cache-Control': 'no-store' } });
        response.cookies.set('np_oauth_email_proof', result.oauthLinkGrant, { httpOnly: true, sameSite: 'lax', secure: origin!.startsWith('https://'), path: '/', maxAge: 10 * 60 });
        return response;
      } catch (error) {
        console.error('[Email authentication] Email verification was not completed.');
        return NextResponse.json({ error: error instanceof EmailAuthError ? error.message : 'Unable to verify email. Please try again.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
      }
    }
    const { email: rawEmail, password, name, signupSource, referralCode, landingVariant, interestedPlan } = body ?? {};

    if (typeof rawEmail !== 'string' || typeof password !== 'string' || !rawEmail.trim() || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }
    const email = rawEmail.trim();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 6 || password.length > 128) {
      return NextResponse.json({ error: 'Password must be between 6 and 128 characters.' }, { status: 400 });
    }
    if (await isThrottled('signup-ip', clientIp(request), 10, 60 * 60_000)) {
      return NextResponse.json({ error: 'Too many sign-up attempts. Please try again later.' }, { status: 429 });
    }

    // Case-insensitive: "Name@Example.com" and "name@example.com" are the same mailbox.
    const existing = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    // Map the incoming intent/source to a stored signupSource + the
    // onboarding stage that controls where the user lands after signup.
    // Direct, website and referral signups land on Home straight away: the
    // "Start building your website" card and the Sprout Guide ask the practice
    // questions one at a time there. Academy keeps its own registration.
    let resolvedSource = 'direct';
    let resolvedStage = 'completed';
    if (signupSource === 'academy' || signupSource === 'academy_cta') {
      resolvedSource = 'academy';
      resolvedStage = 'academy_pending';
    } else if (signupSource === 'website') {
      // Came from the practice-websites landing page — keep the intent so
      // onboarding shows the website-focused flow and lands them in the builder.
      resolvedSource = 'website';
      resolvedStage = 'completed';
    } else if (signupSource === 'referrals') {
      // Came from the referral-network landing page — onboarding pre-selects
      // the referrals track and lands them in the referral hub.
      resolvedSource = 'referrals';
      resolvedStage = 'completed';
    } else if (signupSource === 'tool_preview') {
      // Came from a tool/course preview — skip the generic marketing onboarding
      // so they land directly on the course they signed up for.
      resolvedSource = 'tool_preview';
      resolvedStage = 'completed';
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: (typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : null) ?? email.split('@')[0] ?? 'User',
        plan: 'free',
        signupSource: resolvedSource,
        onboardingStage: resolvedStage,
        cardCredits: WELCOME_CARD_CREDITS,
        // Never grant admin from an unverified password signup; admin roles come only from
        // provider-verified sign-in or an existing admin.
      },
    });

    // Welcome grant: every new account starts with free handwritten-postcard credits.
    if (WELCOME_CARD_CREDITS > 0) {
      try {
        await prisma.creditTransaction.create({
          data: {
            userId: user.id,
            amount: WELCOME_CARD_CREDITS,
            type: 'bonus',
            description: 'Welcome bonus: free handwritten postcard credits',
            balanceAfter: WELCOME_CARD_CREDITS,
          },
        });
      } catch (e) {
        console.error('welcome card-credit grant failed', e);
      }
    }

    // Auto-provision an Outreach mailbox for the new account (best-effort, never
    // blocks signup). Falls back to pending_domain when no eligible domain exists.
    try {
      await provisionMailboxForUser(user.id, { actor: 'system' });
    } catch (e) {
      console.error('outreach mailbox provisioning failed', e);
    }

    // Split-test attribution: which homepage variation (and pricing tier) led to this signup.
    if (landingVariant || interestedPlan) {
      try {
        await prisma.userEvent.create({
          data: {
            userId: user.id,
            eventType: 'marketing',
            eventName: 'signup_attributed',
            page: '/',
            metadata: JSON.stringify({ landingVariant: landingVariant ?? null, interestedPlan: interestedPlan ?? null }),
          },
        });
      } catch (e) {
        console.error('signup attribution event failed', e);
      }
    }

    // Handle referral tracking
    if (referralCode) {
      try {
        const referrer = await prisma.user.findUnique({
          where: { referralCode },
          select: { id: true },
        });
        if (referrer) {
          await prisma.academyReferral.create({
            data: {
              referrerId: referrer.id,
              referredUserId: user.id,
              referredEmail: email,
              source: signupSource === 'academy' ? 'certificate_share' : 'direct_referral',
              converted: true,
              convertedAt: new Date(),
            },
          });
        }
      } catch (refError) {
        console.error('Referral tracking error (non-critical):', refError);
      }
    }

    return NextResponse.json({ id: user.id, email: user.email, name: user.name }, { status: 201 });
  } catch (error: any) {
    console.error('Signup error:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
