import { z } from 'zod';
import type { FeedAction, FeedCursor } from './live-feed-types';

export type BrowserSnapshot = {
  image: string; at: number; width: number; height: number; cursor?: FeedCursor;
  screenshot_id: string; browser_session_id: string; task_id: string; tab_id: string;
  captured_at: string; viewport_width: number; viewport_height: number; device_scale_factor: number;
  image_width: number; image_height: number; url: string; page_title: string;
  agent_id?: string; publisherId?: string; action?: FeedAction;
  action_id?: string; sequence_number: number; page_version: number;
  tabs?: Array<{ id: string; title: string; url: string; active: boolean }>;
};
export class ScreenshotConflict extends Error {}
export type Size = { width: number; height: number };
/** CSS object-contain geometry shared by the image, pointer overlay and input mapping. */
export function containRect(panel: Size, image: Size) {
  const scale = Math.min(panel.width / image.width, panel.height / image.height);
  const width = image.width * scale, height = image.height * scale;
  return { left: (panel.width - width) / 2, top: (panel.height - height) / 2, width, height };
}
export function panelToImage(x: number, y: number, panel: Size, image: Size) {
  const r = containRect(panel, image);
  if (!(r.width > 0 && r.height > 0) || x < r.left || y < r.top || x >= r.left + r.width || y >= r.top + r.height) return null;
  return { x: (x - r.left) / r.width * image.width, y: (y - r.top) / r.height * image.height };
}
export function imageToViewport(x: number, y: number, image: Size, viewport: Size) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= image.width || y >= image.height) throw new ScreenshotConflict('Coordinates are outside the screenshot');
  return { x: x / image.width * viewport.width, y: y / image.height * viewport.height };
}
const number = z.number().finite();
const point = { x: number.min(0).max(4096), y: number.min(0).max(4096) };
const button = z.enum(['left', 'right', 'middle']).default('left');
export const BrowserInputSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('click'), ...point, button, clickCount: z.number().int().min(1).max(2).default(1) }),
  z.object({ kind: z.literal('drag'), ...point, endX: number.min(0).max(4096), endY: number.min(0).max(4096) }),
  z.object({ kind: z.literal('move_mouse'), ...point }),
  z.object({ kind: z.literal('scroll'), ...point, deltaX: number.min(-2000).max(2000), deltaY: number.min(-2000).max(2000) }),
  z.object({ kind: z.literal('press_key'), key: z.string().min(1).max(60).regex(/^(?:(?:Control|Meta|Alt|Shift)\+)*(?:[a-zA-Z0-9]|Enter|Tab|Backspace|Delete|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Space)$/) }),
  z.object({ kind: z.literal('type_text'), text: z.string().min(1).max(3000) }),
  z.object({ kind: z.literal('navigate'), url: z.string().url().max(2000) }),
  z.object({ kind: z.literal('open_tab'), url: z.string().url().max(2000) }),
  z.object({ kind: z.literal('switch_tab'), tabId: z.string().uuid() }),
  z.object({ kind: z.literal('close_tab') }),
  z.object({ kind: z.literal('back') }), z.object({ kind: z.literal('forward') }), z.object({ kind: z.literal('reload') }),
  z.object({ kind: z.literal('screenshot') }), z.object({ kind: z.literal('release') }),
]);
export type BrowserInput = z.infer<typeof BrowserInputSchema>;
export const BoundInputSchema = z.object({
  actionId: z.string().uuid(), screenshotId: z.string().min(1).max(120), sequence: z.number().int().positive(),
  event: BrowserInputSchema,
  panelPoint: z.object({ x: number.min(0).max(20000), y: number.min(0).max(20000) }).optional(),
});
