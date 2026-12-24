import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { loadSender, type SenderUser } from '@/lib/outreach/send';

/** Resolves the signed-in member with identity + outreach preference, or a 401 response. */
export async function requireSender(): Promise<{ user: SenderUser; response?: undefined } | { user?: undefined; response: NextResponse }> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const user = await loadSender({ email });
  if (!user) return { response: NextResponse.json({ error: 'User not found' }, { status: 404 }) };
  return { user };
}
