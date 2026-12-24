export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { generatePresignedUploadUrl, getFileUrl } from '@/lib/s3';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json();
    if (body?.purpose !== 'provider' && !websitePlanAllows((session.user as any)?.plan, 'photo-uploads')) {
      return NextResponse.json(upgradeRequired('photo-uploads'), { status: 403 });
    }

    const action = body?.action || 'presign';

    // Step 1: get a presigned upload URL for a public image.
    if (action === 'presign') {
      const fileName: string = body?.fileName || 'photo.jpg';
      const contentType: string = body?.contentType || 'image/jpeg';
      if (!ALLOWED.includes(contentType)) {
        return NextResponse.json({ error: 'Please upload a JPG, PNG, WEBP or GIF image.' }, { status: 400 });
      }
      const { uploadUrl, cloud_storage_path } = await generatePresignedUploadUrl(fileName, contentType, true);
      return NextResponse.json({ uploadUrl, cloud_storage_path });
    }

    // Step 2: after the client uploads, resolve the public URL to store/display.
    if (action === 'complete') {
      const cloud_storage_path: string = body?.cloud_storage_path;
      const contentType: string = body?.contentType || 'image/jpeg';
      if (!cloud_storage_path) {
        return NextResponse.json({ error: 'Missing file reference' }, { status: 400 });
      }
      const url = await getFileUrl(cloud_storage_path, contentType, true);
      return NextResponse.json({ url, cloud_storage_path });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('[website-photo] error', e?.message || e);
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
  }
}
