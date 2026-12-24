export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { validMailLocation } from '@/lib/mail/locations';

async function currentUser() {
  const session = await auth();
  return session?.user?.email ? prisma.user.findUnique({ where: { email: session.user.email }, include: { practiceProfile: true } }) : null;
}
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const p = user.practiceProfile;
  return NextResponse.json({ senderName: user.name || [user.firstName, user.lastName].filter(Boolean).join(' '), practiceName: p?.practiceName || '', streetAddress: p?.streetAddress || '', suite: p?.suite || '', city: p?.serviceCities[0] || '', state: p?.states[0] || p?.licenseStates[0] || '', zipCode: p?.officeZip || p?.zipCode || '' });
}
export async function PUT(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const b = await req.json();
  const str = (v: unknown) => typeof v === 'string' ? v.trim() : '';
  const f = { streetAddress: str(b.streetAddress), suite: str(b.suite), city: str(b.city), state: str(b.state).toUpperCase(), zipCode: str(b.zipCode) };
  if (!f.streetAddress || f.streetAddress.length > 200 || f.suite.length > 80 || f.city.length > 80 || !validMailLocation(f)) return NextResponse.json({ error: 'Enter a street, city, valid state abbreviation and ZIP.' }, { status: 400 });
  // Keep secondary service areas; update the primary address used by the existing send route.
  const p = user.practiceProfile;
  const data = { streetAddress: f.streetAddress, suite: f.suite || null, serviceCities: [f.city, ...(p?.serviceCities || []).filter(c => c !== p?.serviceCities[0] && c !== f.city)], states: [f.state, ...(p?.states || []).filter(s => s !== p?.states[0] && s !== f.state)], officeZip: f.zipCode, zipCode: f.zipCode };
  await prisma.practiceProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  return NextResponse.json({ saved: true });
}
