export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { askChatnode, chatnodeSession, chatnodeStatus, maySendToChatnode, CHATNODE_SENSITIVE_NOTICE } from '@/lib/support/chatnode';
import { allowMessage } from '@/lib/support/shared';

export async function GET(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  if (new URL(req.url).searchParams.get('export') === 'articles') {
    const articles = await prisma.supportArticle.findMany({ where: { published: true, audience: 'all' }, select: { title: true, body: true, relatedPath: true }, orderBy: { title: 'asc' } });
    const text = ['NP Sprout — published all-audience help articles', 'Review before uploading to ChatNode. This export excludes source uploads, plan-restricted articles, chats and member records.', ...articles.map((a) => `\n## ${a.title}\n\n${a.body}${a.relatedPath ? `\n\nApp page: ${a.relatedPath}` : ''}`)].join('\n\n');
    return new NextResponse(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="np-sprout-chatnode-help.txt"', 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json(chatnodeStatus(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  const { admin, response } = await requireAdmin();
  if (!admin) return response;
  if (!allowMessage(`chatnode-test:${admin.id}`)) return NextResponse.json({ error: 'Please wait before testing again.' }, { status: 429 });
  if (!chatnodeStatus().configured) return NextResponse.json({ error: 'Configure the ChatNode API key and agent ID first.' }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 1000) : '';
  if (!question || body.chatnodeConsent !== true) return NextResponse.json({ error: 'Enter a product question and confirm it contains no sensitive information.' }, { status: 400 });
  if (!maySendToChatnode(question)) return NextResponse.json({ error: CHATNODE_SENSITIVE_NOTICE }, { status: 400 });
  try {
    const session = chatnodeSession(req, admin.id);
    const result = await askChatnode(question, session.id);
    const res = NextResponse.json(result);
    res.cookies.set(session.cookie);
    return res;
  } catch {
    console.error('[chatnode] Admin test failed');
    return NextResponse.json({ error: 'ChatNode could not answer. Check the key, agent access, training status and provider allowance.' }, { status: 502 });
  }
}
