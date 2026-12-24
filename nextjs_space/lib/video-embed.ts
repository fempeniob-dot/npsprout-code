// Safe video embed parsing + sanitizing for the website editor.
// Client + server safe (no server-only imports). Only allowlisted hosts are
// ever turned into iframe URLs. Raw/pasted <iframe> embed code is rejected —
// we only ever accept a plain share/watch link and build the embed URL ourselves.

export type VideoHost = 'youtube' | 'vimeo' | 'loom';

export interface VideoBlock {
  id: string;
  host: VideoHost;
  embedUrl: string;
  title?: string;
  after: string; // section id this video renders after; '' / 'end' => bottom
}

export interface ParseResult {
  ok: boolean;
  host?: VideoHost;
  embedUrl?: string;
  title?: string;
  error?: string;
}

export const VIDEO_SUPPORTED_HINT =
  'Paste a YouTube, Vimeo, or Loom link (e.g. https://youtu.be/… or https://vimeo.com/…).';

// Hostnames we are willing to render inside an iframe.
const ALLOWED_EMBED_HOSTS = new Set<string>([
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'www.loom.com',
]);

function looksLikeEmbedCode(raw: string): boolean {
  return /<\s*iframe|<\s*script|<\s*embed|<\s*object|<\/|srcdoc=/i.test(raw);
}

function extractYouTubeId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = u.pathname.split('/').filter(Boolean)[0];
    return id || null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v');
    if (v) return v;
    const parts = u.pathname.split('/').filter(Boolean);
    // /shorts/<id>, /embed/<id>, /live/<id>
    if (parts.length >= 2 && ['shorts', 'embed', 'live'].includes(parts[0])) {
      return parts[1] || null;
    }
  }
  return null;
}

function extractVimeoId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'vimeo.com') {
    // vimeo.com/<digits>  or  vimeo.com/channels/foo/<digits>
    const parts = u.pathname.split('/').filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      if (/^\d+$/.test(parts[i])) return parts[i];
    }
    return null;
  }
  if (host === 'player.vimeo.com') {
    const parts = u.pathname.split('/').filter(Boolean); // video/<digits>
    const idx = parts.indexOf('video');
    if (idx >= 0 && parts[idx + 1] && /^\d+$/.test(parts[idx + 1])) return parts[idx + 1];
  }
  return null;
}

function extractLoomId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'loom.com') return null;
  const parts = u.pathname.split('/').filter(Boolean); // share/<id> or embed/<id>
  if (parts.length >= 2 && ['share', 'embed'].includes(parts[0])) {
    const id = (parts[1] || '').split('?')[0];
    return id || null;
  }
  return null;
}

/**
 * Parse a user-pasted link into a safe embed URL. Returns a friendly error when
 * the input is embed code or an unsupported host.
 */
export function parseVideoUrl(raw: string): ParseResult {
  const value = (raw || '').trim();
  if (!value) {
    return { ok: false, error: 'Paste a video link to continue.' };
  }
  if (looksLikeEmbedCode(value)) {
    return {
      ok: false,
      error: 'Paste the video link, not the embed code. ' + VIDEO_SUPPORTED_HINT,
    };
  }

  let u: URL;
  try {
    u = new URL(value.startsWith('http') ? value : `https://${value}`);
  } catch {
    return { ok: false, error: 'That does not look like a valid link. ' + VIDEO_SUPPORTED_HINT };
  }

  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    return { ok: false, error: 'Only https links are supported. ' + VIDEO_SUPPORTED_HINT };
  }

  const yt = extractYouTubeId(u);
  if (yt) {
    return { ok: true, host: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${yt}` };
  }
  const vm = extractVimeoId(u);
  if (vm) {
    return { ok: true, host: 'vimeo', embedUrl: `https://player.vimeo.com/video/${vm}` };
  }
  const lm = extractLoomId(u);
  if (lm) {
    return { ok: true, host: 'loom', embedUrl: `https://www.loom.com/embed/${lm}` };
  }

  return {
    ok: false,
    error: 'Only YouTube, Vimeo, and Loom are supported right now. ' + VIDEO_SUPPORTED_HINT,
  };
}

function hostFromEmbedUrl(embedUrl: string): VideoHost | null {
  try {
    const h = new URL(embedUrl).hostname.toLowerCase();
    if (h === 'www.youtube-nocookie.com') return 'youtube';
    if (h === 'player.vimeo.com') return 'vimeo';
    if (h === 'www.loom.com') return 'loom';
  } catch {
    /* ignore */
  }
  return null;
}

function randomId(): string {
  return 'vid_' + Math.random().toString(36).slice(2, 10);
}

/**
 * Server-side defense: accept only well-formed blocks whose embed URL points at
 * an allowlisted host. Anything else is dropped. Never trust client input.
 */
export function sanitizeVideoBlocks(input: unknown): VideoBlock[] {
  if (!Array.isArray(input)) return [];
  const out: VideoBlock[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const embedUrl = typeof r.embedUrl === 'string' ? r.embedUrl.trim() : '';
    if (!embedUrl) continue;
    let host: VideoHost | null = null;
    try {
      const parsed = new URL(embedUrl);
      if (parsed.protocol !== 'https:') continue;
      if (!ALLOWED_EMBED_HOSTS.has(parsed.hostname.toLowerCase())) continue;
      host = hostFromEmbedUrl(embedUrl);
    } catch {
      continue;
    }
    if (!host) continue;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 40) : randomId();
    const after = typeof r.after === 'string' ? r.after.trim().slice(0, 40) : '';
    let title: string | undefined;
    if (typeof r.title === 'string' && r.title.trim()) {
      title = r.title.trim().slice(0, 120);
    }
    out.push({ id, host, embedUrl, after, ...(title ? { title } : {}) });
    if (out.length >= 24) break; // sane cap
  }
  return out;
}
