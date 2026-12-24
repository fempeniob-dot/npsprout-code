export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

// Retired: sign-in goes through the authentication provider flow, which applies throttling.
// This legacy endpoint was unused and acted as an unthrottled password oracle.
export async function POST() {
  return NextResponse.json({ error: 'This endpoint has been retired. Please sign in from the app.' }, { status: 410 });
}
