export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { phoneValidationError } from '@/lib/phone-validation';
import { zipStateMismatchMessage } from '@/lib/us-geo';
import { prisma } from '@/lib/db';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { patientGroups, normalizeDeliveryModes, onboardingAnswers } from '@/lib/practice-answer-options';
import { insuranceList, insuranceMetadata } from '@/lib/insurance-options';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const { password, ...safeUser } = user;
    return NextResponse.json(safeUser);
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const phoneError = phoneValidationError(body?.phone);
    if (phoneError) return NextResponse.json({ error: phoneError, field: 'phone' }, { status: 400 });

    // A ZIP must belong to the practice's primary state. The picker can auto-fill a ZIP, so a
    // mismatch here means bad data was generated rather than typed — reject it instead of saving.
    if (body?.zipCode) {
      const existing = await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { states: true } });
      const statesForCheck: string[] = Array.isArray(body?.states) ? body.states : (existing?.states ?? []);
      const primaryState = statesForCheck.map((s: string) => String(s || '').trim()).filter(Boolean)[0];
      const zipError = zipStateMismatchMessage(String(body.zipCode), primaryState);
      if (zipError) return NextResponse.json({ error: zipError, field: 'zipCode' }, { status: 400 });
    }

    // Update user fields (name, preferredGoal)
    const userUpdate: Record<string, any> = {};
    if (body?.name) userUpdate.name = body.name;
    if (body?.firstName) userUpdate.firstName = body.firstName;
    if (body?.lastName) userUpdate.lastName = body.lastName;
    if (body?.preferredGoal !== undefined) userUpdate.preferredGoal = body.preferredGoal;
    if (body?.onboardingStage) userUpdate.onboardingStage = body.onboardingStage;
    // Optional additions preserve existing callers that only update account details.
    const patientData: Record<string, any> = {};
    if (body.ageGroups !== undefined || body.populations !== undefined) {
      if ((body.ageGroups !== undefined && !Array.isArray(body.ageGroups)) || (body.populations !== undefined && !Array.isArray(body.populations))) {
        return NextResponse.json({ error: 'Patient groups must be lists.' }, { status: 400 });
      }
      const existing = await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { ageGroups: true, populations: true } });
      Object.assign(patientData, patientGroups(body.ageGroups ?? existing?.ageGroups, body.populations ?? existing?.populations));
    }
    if (body.deliveryModes !== undefined) {
      if (!Array.isArray(body.deliveryModes)) return NextResponse.json({ error: 'Delivery modes must be a list.' }, { status: 400 });
      patientData.deliveryModes = normalizeDeliveryModes(body.deliveryModes);
    }
    const insuranceChanged = body.insurances !== undefined || body.insuranceNotSure !== undefined;
    if (body.insurances !== undefined && !Array.isArray(body.insurances)) return NextResponse.json({ error: 'Insurance choices must be a list.' }, { status: 400 });
    if (body.insuranceNotSure !== undefined && typeof body.insuranceNotSure !== 'boolean') return NextResponse.json({ error: 'Insurance status must be true or false.' }, { status: 400 });
    if (body.source === 'onboarding' || insuranceChanged) {
      const existing = await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { onboardingAnswers: true } });
      const metadata = existing?.onboardingAnswers && typeof existing.onboardingAnswers === 'object' && !Array.isArray(existing.onboardingAnswers) ? existing.onboardingAnswers : {};
      patientData.onboardingAnswers = { ...metadata, ...(body.source === 'onboarding' ? onboardingAnswers(body) : {}) };
      if (insuranceChanged) {
        patientData.onboardingAnswers = insuranceMetadata(patientData.onboardingAnswers, body.insuranceNotSure === true);
        if (body.insurances !== undefined || body.insuranceNotSure === true) {
          const selected = body.insuranceNotSure === true ? [] : insuranceList(body.insurances);
          patientData.insurances = selected;
          patientData.insurancePanels = selected;
          if (body.source === 'onboarding') patientData.onboardingAnswers.insurances = selected.join(', ');
        }
      }
      if (body.source === 'onboarding' && Array.isArray(body.states)) patientData.licenseStates = body.states;
    }

    // Upsert practice profile
    const profile = await prisma.practiceProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        practiceName: body?.practiceName ?? null,
        practiceType: body?.practiceType ?? 'solo',
        specialties: body?.specialties ?? [],
        states: body?.states ?? [],
        insurances: body?.insurances ?? [],
        serviceCities: body?.serviceCities ?? [],
        bookingLink: body?.bookingLink ?? null,
        website: body?.website ?? null,
        bio: body?.bio ?? null,
        tagline: body?.tagline ?? null,
        yearsExperience: body?.yearsExperience ?? null,
        education: body?.education ?? null,
        certifications: body?.certifications ?? [],
        feeModel: body?.feeModel ?? null,
        feeModels: body?.feeModels ?? [],
        zipCode: body?.zipCode ?? null,
        phone: body?.phone ?? null,
        npi: body?.npi ?? null,
        googlePlaceId: body?.googlePlaceId ?? null,
        ptProfileUrl: body?.ptProfileUrl ?? null,
        ...patientData,
      },
      update: {
        ...(body?.practiceName !== undefined && { practiceName: body.practiceName }),
        ...(body?.practiceType !== undefined && { practiceType: body.practiceType }),
        ...(body?.specialties !== undefined && { specialties: body.specialties }),
        ...(body?.states !== undefined && { states: body.states }),
        ...(body?.insurances !== undefined && { insurances: body.insurances }),
        ...(body?.serviceCities !== undefined && { serviceCities: body.serviceCities }),
        ...(body?.bookingLink !== undefined && { bookingLink: body.bookingLink }),
        ...(body?.website !== undefined && { website: body.website }),
        ...(body?.bio !== undefined && { bio: body.bio }),
        ...(body?.tagline !== undefined && { tagline: body.tagline }),
        ...(body?.yearsExperience !== undefined && { yearsExperience: body.yearsExperience }),
        ...(body?.education !== undefined && { education: body.education }),
        ...(body?.certifications !== undefined && { certifications: body.certifications }),
        ...(body?.feeModel !== undefined && { feeModel: body.feeModel }),
        ...(body?.feeModels !== undefined && { feeModels: body.feeModels }),
        ...(body?.zipCode !== undefined && { zipCode: body.zipCode }),
        ...(body?.phone !== undefined && { phone: body.phone }),
        ...(body?.npi !== undefined && { npi: body.npi }),
        ...(body?.googlePlaceId !== undefined && { googlePlaceId: body.googlePlaceId }),
        ...(body?.ptProfileUrl !== undefined && { ptProfileUrl: body.ptProfileUrl }),
        ...(body?.lastPtRefreshAt !== undefined && { lastPtRefreshAt: body.lastPtRefreshAt }),
        ...patientData,
      },
    });

    if (Object.keys(userUpdate).length > 0) {
      await prisma.user.update({ where: { id: user.id }, data: userUpdate });
    }

    if (profile.bio && (profile.specialties?.length ?? 0) > 0 && (profile.states?.length ?? 0) > 0) {
      await recordEvent(user.id, ACTIVATION_EVENTS.PROFILE_COMPLETED, { source: 'profile' }, { once: true });
    }

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
