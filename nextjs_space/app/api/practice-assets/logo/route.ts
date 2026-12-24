export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { generatePresignedUploadUrl, getFileUrl } from '@/lib/s3';
import { createS3Client, getBucketConfig } from '@/lib/aws-config';
import { PutObjectCommand } from '@aws-sdk/client-s3';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const action = body?.action || 'presign';

    // --- Direct upload flow (presign -> client PUT -> complete) ---
    if (action === 'presign') {
      const fileName: string = body?.fileName || 'logo.png';
      const contentType: string = body?.contentType || 'image/png';
      if (!ALLOWED.includes(contentType)) {
        return NextResponse.json({ error: 'Please upload a JPG, PNG, WEBP or GIF image.' }, { status: 400 });
      }
      const { uploadUrl, cloud_storage_path } = await generatePresignedUploadUrl(fileName, contentType, true);
      return NextResponse.json({ uploadUrl, cloud_storage_path });
    }

    if (action === 'complete') {
      const cloud_storage_path: string = body?.cloud_storage_path;
      const contentType: string = body?.contentType || 'image/png';
      if (!cloud_storage_path) {
        return NextResponse.json({ error: 'Missing file reference' }, { status: 400 });
      }
      const url = await getFileUrl(cloud_storage_path, contentType, true);
      return NextResponse.json({ url, cloud_storage_path });
    }

    // --- AI logo generation flow ---
    if (action === 'generate') {
      const apiKey = process.env.ABACUSAI_API_KEY;
      if (!apiKey) {
        return NextResponse.json({ error: 'Image generation is not configured.' }, { status: 500 });
      }
      const practiceName: string = (body?.practiceName || '').toString().trim();
      const specialty: string = (body?.specialty || '').toString().trim();
      const brandColor: string = (body?.brandColor || '#6B46C1').toString().trim();
      const style: string = (body?.style || 'modern').toString().trim();

      if (!practiceName) {
        return NextResponse.json({ error: 'Add your practice name first so the logo can be built around it.' }, { status: 400 });
      }

      const prompt = `Design a clean, professional VECTOR-STYLE LOGO for a mental health / psychiatric practice.
Practice name: "${practiceName}".${specialty ? ` Specialty focus: ${specialty}.` : ''}
Style: ${style}, minimal, trustworthy, calming, healthcare-appropriate. Flat design, simple geometric mark plus the practice name in a clean modern sans-serif.
Use the brand color ${brandColor} as the dominant color with tasteful neutral accents.
Centered composition on a solid WHITE background, generous padding, no photorealism, no human faces, no stock-photo look, no busy gradients, crisp edges suitable for a logo. High legibility of the practice name.`;

      const aiRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'nano_banana_pro',
          messages: [{ role: 'user', content: prompt }],
          modalities: ['image'],
          image_config: { num_images: 1, aspect_ratio: '1:1' },
        }),
      });

      if (!aiRes.ok) {
        const errText = await aiRes.text().catch(() => '');
        console.error('[logo generate] LLM error', aiRes.status, errText.slice(0, 300));
        return NextResponse.json({ error: 'Logo generation failed. Please try again.' }, { status: 502 });
      }

      const aiData = await aiRes.json();
      const dataUrl: string | undefined =
        aiData?.choices?.[0]?.message?.images?.[0]?.image_url?.url ||
        aiData?.choices?.[0]?.message?.images?.[0]?.url;

      if (!dataUrl || !dataUrl.startsWith('data:')) {
        console.error('[logo generate] no image in response');
        return NextResponse.json({ error: 'The generator did not return an image. Please try again.' }, { status: 502 });
      }

      // data:image/png;base64,XXXX
      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
      if (!match) {
        return NextResponse.json({ error: 'Received an unreadable image. Please try again.' }, { status: 502 });
      }
      const contentType = match[1];
      const buffer = Buffer.from(match[2], 'base64');

      const ext = contentType.split('/')[1]?.replace('+xml', '') || 'png';
      const s3 = createS3Client();
      const { bucketName, folderPrefix } = getBucketConfig();
      const cloud_storage_path = `${folderPrefix}public/uploads/${Date.now()}-generated-logo.${ext}`;
      await s3.send(new PutObjectCommand({
        Bucket: bucketName,
        Key: cloud_storage_path,
        Body: buffer,
        ContentType: contentType,
      }));
      const url = await getFileUrl(cloud_storage_path, contentType, true);
      return NextResponse.json({ url, cloud_storage_path });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[practice-assets/logo] error', e?.message || e);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
