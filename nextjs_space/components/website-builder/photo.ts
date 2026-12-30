// The picture is drawn again before it is sent: as JPG, or PNG when parts are see-through, the right way up,
// at most 2400 px on the long side. That turns HEIC into JPG where the browser can open it, and drops hidden
// data such as the place where it was taken.
import { PHOTO_MAX_BYTES } from '@/lib/website-workspace/contract';

const LONG_SIDE = 2400;
export type Prepared = { ok: true; blob: Blob } | { ok: false; code: 'type' | 'big' };
const NOT_THIS: Prepared = { ok: false, code: 'type' };

export async function preparePhoto(file: File): Promise<Prepared> {
  if (file.size > PHOTO_MAX_BYTES) return { ok: false, code: 'big' };
  // A GIF is refused, also under another name.
  const start = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  if (file.type === 'image/gif' || String.fromCharCode(...start) === 'GIF') return NOT_THIS;
  const url = URL.createObjectURL(file);
  try {
    // An image element is turned the right way up by the browser, and is drawn that way.
    const image = new Image();
    await new Promise<void>((done, fail) => { image.onload = () => done(); image.onerror = () => fail(new Error('Not a picture')); image.src = url; });
    const scale = Math.min(1, LONG_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale)), height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return NOT_THIS;
    context.drawImage(image, 0, 0, width, height);
    let clear = false;
    if (file.type !== 'image/jpeg') {
      const { data } = context.getImageData(0, 0, width, height);
      for (let at = 3; at < data.length && !clear; at += 4) clear = data[at] < 255;
    }
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, clear ? 'image/png' : 'image/jpeg', 0.9));
    if (!blob) return NOT_THIS;
    return blob.size > PHOTO_MAX_BYTES ? { ok: false, code: 'big' } : { ok: true, blob };
  } catch { return NOT_THIS; } finally { URL.revokeObjectURL(url); }
}
