import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import {
  PutObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { createS3Client, getBucketConfig } from '@/lib/aws-config';

export const dynamic = 'force-dynamic';

// Synthesizes guide narration via ElevenLabs TTS and caches the MP3 in S3
// (keyed by a SHA-256 of voice-id + text) so each guide step is only
// generated once.  When the ELEVENLABS_API_KEY is not set, returns 503 and
// the client falls back to the browser's built-in Web Speech voice.

const ELEVENLABS_BASE = 'https://api.elevenlabs.io/v1';

function elevenLabsKey(): string | null {
  const k = (process.env.ELEVENLABS_API_KEY ?? '').trim();
  return k || null;
}

export async function POST(req: NextRequest) {
  const apiKey = elevenLabsKey();
  if (!apiKey) {
    return NextResponse.json({ error: 'tts_not_configured' }, { status: 503 });
  }

  let text = '';
  let voiceId = '';
  try {
    const body = await req.json();
    text = typeof body?.text === 'string' ? body.text.trim() : '';
    voiceId = typeof body?.voice === 'string' && body.voice.trim()
      ? body.voice.trim()
      : (process.env.ELEVENLABS_VOICE_ID ?? '21m00Tcm4TlvDq8ikWAM'); // Rachel
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  if (!text) {
    return NextResponse.json({ error: 'missing_text' }, { status: 400 });
  }
  // Reasonable upper bound for a single guide step.
  if (text.length > 2000) text = text.slice(0, 2000);

  const modelId = process.env.ELEVENLABS_MODEL_ID ?? 'eleven_turbo_v2_5';
  const hash = createHash('sha256').update(`${voiceId}|${modelId}|${text}`).digest('hex');
  const { bucketName, folderPrefix } = getBucketConfig();
  const region = process.env.AWS_REGION ?? 'us-east-1';
  const key = `${folderPrefix}public/guide-voice/${hash}.mp3`;
  const publicUrl = `https://${bucketName}.s3.${region}.amazonaws.com/${key
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  const s3 = createS3Client();

  // Return the cached audio if we've already synthesized this text.
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucketName, Key: key }));
    return NextResponse.json({ url: publicUrl, cached: true });
  } catch {
    // Not cached yet — fall through and synthesize.
  }

  // Ask ElevenLabs to synthesize the text.
  let mp3: Buffer;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    const res = await fetch(
      `${ELEVENLABS_BASE}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
        signal: controller.signal,
      },
    );
    clearTimeout(timeout);
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[guide-voice] ElevenLabs error', res.status, detail.slice(0, 300));
      return NextResponse.json({ error: 'tts_upstream_error' }, { status: 502 });
    }
    const arr = await res.arrayBuffer();
    mp3 = Buffer.from(arr);
    if (!mp3.length) {
      return NextResponse.json({ error: 'tts_empty' }, { status: 502 });
    }
  } catch (err) {
    console.error('[guide-voice] ElevenLabs unreachable', err);
    return NextResponse.json({ error: 'tts_unreachable' }, { status: 502 });
  }

  // Cache the audio in S3 as a public object.
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: mp3,
        ContentType: 'audio/mpeg',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  } catch {
    // If caching fails we still can't stream easily; surface an error so the
    // client falls back to the browser voice.
    return NextResponse.json({ error: 'cache_failed' }, { status: 502 });
  }

  return NextResponse.json({ url: publicUrl, cached: false });
}
