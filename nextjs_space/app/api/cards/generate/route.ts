import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const CARD_STYLES: Record<string, { bg: string; accent: string; font: string; label: string }> = {
  'warm-blue': {
    bg: '#f0f7fc',
    accent: '#074469',
    font: "'Georgia', 'Times New Roman', serif",
    label: 'Classic Blue',
  },
  'soft-sage': {
    bg: '#f5f9f5',
    accent: '#2d6a4f',
    font: "'Georgia', 'Times New Roman', serif",
    label: 'Sage Green',
  },
  'warm-cream': {
    bg: '#faf8f5',
    accent: '#8b6914',
    font: "'Georgia', 'Times New Roman', serif",
    label: 'Warm Gold',
  },
  'modern-slate': {
    bg: '#f8f9fa',
    accent: '#334155',
    font: "'Helvetica Neue', Arial, sans-serif",
    label: 'Modern Slate',
  },
};

const CARD_TYPES = [
  'referral_thank_you',
  'introduction',
  'holiday_greeting',
  'congratulations',
  'thinking_of_you',
] as const;

type CardType = typeof CARD_TYPES[number];

function getCardTypeLabel(type: CardType): string {
  const labels: Record<CardType, string> = {
    referral_thank_you: 'Referral Thank You',
    introduction: 'Introduction',
    holiday_greeting: 'Holiday Greeting',
    congratulations: 'Congratulations',
    thinking_of_you: 'Thinking of You',
  };
  return labels[type];
}

function getSystemPrompt(type: CardType, senderName: string, recipientName: string, recipientSpecialty?: string): string {
  const contextMap: Record<CardType, string> = {
    referral_thank_you: `Write a warm, professional thank-you message from ${senderName} (a psychiatric nurse practitioner) to ${recipientName}${recipientSpecialty ? ` (a ${recipientSpecialty})` : ''} who recently referred a patient. Express genuine gratitude, mention that you take the trust seriously, and that you'll keep them in the loop on the patient's care (with consent). Close warmly.`,
    introduction: `Write a warm professional introduction note from ${senderName} (a psychiatric NP who recently opened/is growing their practice) to ${recipientName}${recipientSpecialty ? ` (a ${recipientSpecialty})` : ''}. Keep it friendly, not salesy. Mention that you specialize in psychiatric medication management and would love to be a resource for their patients who need it. Suggest coffee or a brief chat.`,
    holiday_greeting: `Write a warm holiday/seasonal greeting from ${senderName} (a psychiatric NP) to ${recipientName}${recipientSpecialty ? ` (a ${recipientSpecialty})` : ''}. Express appreciation for the professional relationship, wish them well, and keep it brief and genuine. Do NOT mention specific holidays — keep it seasonal and inclusive.`,
    congratulations: `Write a brief, genuine congratulations note from ${senderName} (a psychiatric NP) to ${recipientName}${recipientSpecialty ? ` (a ${recipientSpecialty})` : ''} on a professional achievement. Keep it warm and authentic. Mention you value the professional relationship.`,
    thinking_of_you: `Write a warm "checking in" note from ${senderName} (a psychiatric NP) to ${recipientName}${recipientSpecialty ? ` (a ${recipientSpecialty})` : ''}. This is to maintain the professional relationship. Keep it genuine and brief — mention you appreciate them and are always available if their patients need psychiatric support.`,
  };
  return contextMap[type];
}

function buildCardHtml(
  message: string,
  senderName: string,
  recipientName: string,
  cardType: CardType,
  style: string,
  practiceName?: string
): string {
  const s = CARD_STYLES[style] || CARD_STYLES['warm-blue'];
  const typeLabel = getCardTypeLabel(cardType);
  
  // Decorative SVG elements
  const cornerDecor = `<svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="https://image.shutterstock.com/image-vector/minimal-decorative-corner-ornament-set-260nw-2743810603.jpg" style="position:absolute;top:0;left:0;opacity:0.12"><path d="M0 0C0 44.18 35.82 80 80 80V60C46.86 60 20 33.14 20 0H0Z" fill="${s.accent}"/></svg>`;
  const cornerDecorBR = `<svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;bottom:0;right:0;opacity:0.12;transform:rotate(180deg)"><path d="M0 0C0 44.18 35.82 80 80 80V60C46.86 60 20 33.14 20 0H0Z" fill="${s.accent}"/></svg>`;

  const formattedMessage = message.split('\n').filter(l => l.trim()).map(l => `<p style="margin:0 0 12px 0;">${l}</p>`).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=Inter:wght@300;400;500&display=swap');
    * { margin: 0; padding: 0; box-sizing: border-box; }
  </style>
</head>
<body style="width:5in;height:7in;margin:0;padding:0;background:white;">
  <!-- FRONT OF CARD -->
  <div style="width:5in;height:3.5in;background:${s.bg};display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;border-bottom:2px solid ${s.accent}20;">
    ${cornerDecor}
    ${cornerDecorBR}
    <div style="text-align:center;padding:40px;position:relative;z-index:1;">
      <div style="width:48px;height:2px;background:${s.accent};margin:0 auto 20px;opacity:0.4;"></div>
      <div style="font-family:'Crimson Text',${s.font};font-size:28px;color:${s.accent};font-weight:600;letter-spacing:0.5px;line-height:1.3;">
        ${typeLabel}
      </div>
      <div style="width:48px;height:2px;background:${s.accent};margin:20px auto 16px;opacity:0.4;"></div>
      <div style="font-family:'Inter','Helvetica Neue',sans-serif;font-size:11px;color:${s.accent};opacity:0.6;letter-spacing:2px;text-transform:uppercase;">
        for ${recipientName}
      </div>
    </div>
  </div>

  <!-- INSIDE OF CARD -->
  <div style="width:5in;height:3.5in;background:white;padding:36px 40px;display:flex;flex-direction:column;justify-content:space-between;position:relative;">
    <div style="font-family:'Crimson Text',${s.font};font-size:13.5px;color:#333;line-height:1.75;">
      ${formattedMessage}
    </div>
    <div style="border-top:1px solid ${s.accent}15;padding-top:12px;margin-top:16px;">
      <div style="font-family:'Crimson Text',${s.font};font-size:14px;color:${s.accent};font-style:italic;">With appreciation,</div>
      <div style="font-family:'Crimson Text',${s.font};font-size:16px;color:${s.accent};font-weight:600;margin-top:4px;">${senderName}</div>
      ${practiceName ? `<div style="font-family:'Inter','Helvetica Neue',sans-serif;font-size:10px;color:#888;margin-top:2px;letter-spacing:0.5px;">${practiceName}</div>` : ''}
    </div>
  </div>
</body>
</html>`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await request.json();
    const { cardType, recipientName, recipientSpecialty, style, customMessage, contactId } = body;

    if (!cardType || !recipientName) {
      return NextResponse.json({ error: 'Card type and recipient name are required' }, { status: 400 });
    }

    const senderName = user.name || user.firstName || 'Your Name';
    const practiceName = user.practiceProfile?.practiceName || undefined;
    const selectedStyle = style || 'warm-blue';

    let message = customMessage;

    // If no custom message, generate one with AI
    if (!message) {
      const systemPrompt = getSystemPrompt(cardType, senderName, recipientName, recipientSpecialty);
      try {
        const aiResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet',
            messages: [
              { role: 'system', content: 'You write brief, warm, professional notes for healthcare providers. Keep messages to 4-6 sentences max. Sound genuine and human — not corporate. Do NOT include a subject line, greeting line (like "Dear..."), or closing (like "Sincerely,"). Just write the body of the note.' },
              { role: 'user', content: systemPrompt },
            ],
            max_tokens: 300,
            temperature: 0.8,
          }),
        });
        const aiData = await aiResponse.json();
        message = aiData.choices?.[0]?.message?.content?.trim() || '';
      } catch (err) {
        console.error('AI generation error:', err);
        message = `Thank you so much for the trust you place in our professional relationship. I genuinely appreciate it and look forward to continuing to work together to support our shared patients.\n\nPlease don't hesitate to reach out anytime — I'm always here as a resource.`;
      }
    }

    // Generate the card HTML
    const cardHtml = buildCardHtml(message, senderName, recipientName, cardType, selectedStyle, practiceName);

    // Generate PDF via HTML2PDF API
    const createResponse = await fetch('https://apps.abacus.ai/api/createConvertHtmlToPdfRequest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        html_content: cardHtml,
        pdf_options: {
          width: '5in',
          height: '7in',
          margin: { top: '0', right: '0', bottom: '0', left: '0' },
          print_background: true,
        },
        base_url: process.env.NEXTAUTH_URL || '',
      }),
    });

    if (!createResponse.ok) {
      const err = await createResponse.json().catch(() => ({ error: 'PDF request failed' }));
      console.error('PDF create error:', err);
      return NextResponse.json({ error: 'Failed to start card generation' }, { status: 500 });
    }

    const { request_id } = await createResponse.json();
    if (!request_id) {
      return NextResponse.json({ error: 'No request ID returned' }, { status: 500 });
    }

    // Poll for PDF completion
    let attempts = 0;
    const maxAttempts = 60;
    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      const statusResponse = await fetch('https://apps.abacus.ai/api/getConvertHtmlToPdfStatus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id, deployment_token: process.env.ABACUSAI_API_KEY }),
      });
      const statusResult = await statusResponse.json();
      const status = statusResult?.status || 'FAILED';

      if (status === 'SUCCESS') {
        const pdfBase64 = statusResult?.result?.result;
        if (pdfBase64) {
          // Log the milestone
          try {
            await prisma.userMilestone.upsert({
              where: { userId_milestone: { userId: user.id, milestone: 'first_card_created' } },
              update: {},
              create: { userId: user.id, milestone: 'first_card_created', metadata: { label: 'Created first personalized card' } },
            });
          } catch (e) { /* ignore milestone errors */ }

          return NextResponse.json({
            success: true,
            pdf: pdfBase64,
            message,
            cardType,
            recipientName,
          });
        }
        return NextResponse.json({ error: 'PDF generated but no data returned' }, { status: 500 });
      } else if (status === 'FAILED') {
        return NextResponse.json({ error: 'Card generation failed' }, { status: 500 });
      }
      attempts++;
    }

    return NextResponse.json({ error: 'Card generation timed out' }, { status: 500 });
  } catch (error) {
    console.error('Card generation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Preview endpoint - returns just the message without PDF
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await request.json();
    const { cardType, recipientName, recipientSpecialty } = body;
    const senderName = user.name || user.firstName || 'Your Name';

    const systemPrompt = getSystemPrompt(cardType, senderName, recipientName, recipientSpecialty);
    
    const aiResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet',
        messages: [
          { role: 'system', content: 'You write brief, warm, professional notes for healthcare providers. Keep messages to 4-6 sentences max. Sound genuine and human — not corporate. Do NOT include a subject line, greeting line (like "Dear..."), or closing (like "Sincerely,"). Just write the body of the note.' },
          { role: 'user', content: systemPrompt },
        ],
        max_tokens: 300,
        temperature: 0.8,
      }),
    });
    const aiData = await aiResponse.json();
    const message = aiData.choices?.[0]?.message?.content?.trim() || '';

    return NextResponse.json({ success: true, message });
  } catch (error) {
    console.error('Message generation error:', error);
    return NextResponse.json({ error: 'Failed to generate message' }, { status: 500 });
  }
}
