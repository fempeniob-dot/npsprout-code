import assert from 'node:assert/strict';
import { PHOTO_MAX_BYTES } from '../lib/website-workspace/contract';
import { preparePhoto } from '../components/website-builder/photo';

// The picture is drawn again in the browser before it is sent. The browser here is made up.
const globals: any = globalThis;
let decodes = true, natural = { width: 4000, height: 3000 }, alpha = 255;
const drawn: number[][] = [], saved: { type: string; quality: number }[] = [];
globals.Image = class {
  onload?: () => void; onerror?: () => void; naturalWidth = natural.width; naturalHeight = natural.height;
  set src(_: string) { queueMicrotask(() => (decodes ? this.onload?.() : this.onerror?.())); }
};
globals.document = { createElement: () => {
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ drawImage: (_: unknown, ...box: number[]) => drawn.push(box), getImageData: () => ({ data: new Uint8ClampedArray([10, 20, 30, alpha]) }) }),
    toBlob: (done: (blob: Blob) => void, type: string, quality: number) => { saved.push({ type, quality }); done(new Blob(['pixels'], { type })); },
  };
  return canvas;
} };
const file = (type: string, bytes: any = 'picture', size?: number) => {
  const made = new File([bytes], 'a', { type });
  if (size) Object.defineProperty(made, 'size', { value: size });
  return made;
};
const outcome = async (input: File) => { const result = await preparePhoto(input); return result.ok ? result.blob.type : result.code; };

async function main() {
  assert.equal(await outcome(file('image/jpeg')), 'image/jpeg');
  assert.deepEqual(drawn.at(-1), [0, 0, 2400, 1800], 'at most 2400 on the long side');
  natural = { width: 800, height: 1000 }; await outcome(file('image/jpeg')); assert.deepEqual(drawn.at(-1), [0, 0, 800, 1000], 'never made larger');
  // HEIC and WebP become JPG, unless parts are see-through.
  assert.equal(await outcome(file('image/heic')), 'image/jpeg'); assert.equal(await outcome(file('image/webp')), 'image/jpeg');
  alpha = 0; assert.equal(await outcome(file('image/png')), 'image/png'); assert.equal(await outcome(file('image/jpeg')), 'image/jpeg'); alpha = 255;
  assert.equal(await outcome(file('image/png', 'picture', PHOTO_MAX_BYTES + 1)), 'big');
  assert.equal(await outcome(file('image/gif')), 'type'); assert.equal(await outcome(file('image/png', 'GIF89a...')), 'type', 'a GIF under another name');
  decodes = false; assert.equal(await outcome(file('image/heic')), 'type', 'the browser cannot open it');
  console.log('website builder photo: ok');
}
main().catch(e => { console.error(e); process.exit(1); });
