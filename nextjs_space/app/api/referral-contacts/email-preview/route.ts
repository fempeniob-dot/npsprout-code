export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { requireSender } from '@/lib/outreach/session';
import { decideFormat, identityFor, publicBaseUrl } from '@/lib/outreach/send';
import { renderOutreachEmail } from '@/lib/outreach/render';

/**
 * Legacy HTML preview used by the coach dialog. Renders through the shared engine so the
 * preview is exactly what the recipient gets, including the Pro gate on branded HTML
 * (a Free/Starter member asking for branded sees the plain version, with an `X-Outreach-Format` header).
 * Body: { message, branded?, format?, layout? }
 */
export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireSender();
    if (!user) return response;
    const b = await request.json().catch(() => ({}));
    const requestedFormat = typeof b.format === 'string' ? b.format : b.branded === true ? 'branded' : null;
    const decision = decideFormat(user, requestedFormat, typeof b.layout === 'string' ? b.layout : null);
    const baseUrl = publicBaseUrl(request);
    const identity = identityFor(user, baseUrl);
    const body = typeof b.message === 'string' && b.message.trim()
      ? String(b.message)
      : 'Dear Colleague,\n\nThis is a sample of your outreach email. Your real message will appear here.\n\nWarmly,';
    const rendered = renderOutreachEmail({ identity, contact: null, subject: 'Preview', body, format: decision.format, layout: decision.layout, baseUrl, includeTracking: false });
    return new NextResponse(rendered.html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Outreach-Format': decision.format,
        'X-Outreach-Downgraded': decision.downgraded ? '1' : '0',
      },
    });
  } catch (error) {
    console.error('Email preview error:', error);
    return NextResponse.json({ error: 'Preview failed' }, { status: 500 });
  }
}
