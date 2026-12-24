export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { buildConciergeSystemPrompt } from '@/lib/concierge-knowledge';
import { clientIp, isThrottled } from '@/lib/request-throttle';
import { askChatnode, chatnodeSession, chatnodeStatus, maySendToChatnode, CHATNODE_SENSITIVE_NOTICE } from '@/lib/support/chatnode';

type ChatMessage = { role: 'user' | 'assistant' | 'system'; content: string };

export async function POST(req: NextRequest) {
  try {
    // Public, unauthenticated LLM endpoint: cap per-IP usage to bound cost and abuse.
    if (await isThrottled('concierge-ip', clientIp(req), 30, 15 * 60_000)) {
      return NextResponse.json(
        { reply: "You've sent a lot of messages in a short time — please wait a few minutes and try again." },
        { status: 429 }
      );
    }
    const body = await req.json();
    const incoming: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];

    // Keep only user/assistant turns, cap length, and cap message size for safety.
    const cleaned = incoming
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));

    let providerNotice: string | undefined;
    if (chatnodeStatus().provider === 'chatnode') {
      if (body.chatnodeConsent !== true) return NextResponse.json({ reply: 'Please agree to the ChatNode product-help notice before sending.' }, { status: 400 });
      const question = cleaned[cleaned.length - 1];
      if (!question || question.role !== 'user' || !question.content.trim()) return NextResponse.json({ reply: 'Please enter a product-help question.' }, { status: 400 });
      if (!maySendToChatnode(question.content)) return NextResponse.json({ reply: CHATNODE_SENSITIVE_NOTICE }, { status: 400 });
      try {
        const chatSession = chatnodeSession(req);
        const result = await askChatnode(question.content, chatSession.id);
        const response = NextResponse.json({ reply: result.answer, provider: 'chatnode' });
        response.cookies.set(chatSession.cookie);
        return response;
      } catch {
        console.error('[concierge] ChatNode unavailable; using built-in support');
        providerNotice = 'ChatNode is unavailable. This answer uses our existing help system.';
      }
    }

    const messages = [
      { role: 'system' as const, content: buildConciergeSystemPrompt() },
      ...cleaned,
    ];

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { reply: "I'm having trouble connecting right now. Please try again in a moment, or start your free account and a Customer Success Specialist will reach out to help." },
        { status: 200 }
      );
    }

    const llmRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        messages,
        max_tokens: 500,
        temperature: 0.6,
      }),
    });

    if (!llmRes.ok) {
      const errText = await llmRes.text().catch(() => '');
      console.error('Concierge LLM error:', llmRes.status, errText);
      return NextResponse.json(
        { reply: "I'm having a little trouble thinking right now — mind trying that again? In the meantime, getting started is free and there's nothing to pay yet." },
        { status: 200 }
      );
    }

    const data = await llmRes.json();
    const reply: string = data?.choices?.[0]?.message?.content ?? '';

    return NextResponse.json({
      provider: providerNotice ? 'builtin-fallback' : 'builtin',
      providerNotice,
      reply:
        reply?.trim() ||
        "I'd love to help with that! Could you tell me a little more about your practice and what you're hoping to grow?",
    });
  } catch (err) {
    console.error('Concierge chat error:', err);
    return NextResponse.json(
      { reply: "Sorry, something went wrong on my end. Please try again — or start your free account and we'll reach out to help." },
      { status: 200 }
    );
  }
}
