'use client';

import type { PageAgentTool } from '@page-agent/core';
import { z } from 'zod/v4';
import { VISION_EXCLUDED, VISION_MAX_CALLS, VISION_MAX_IMAGE_CHARS, redactVisionText, visionPageAllowed, visionSignal } from './vision-policy';

export const visionInput = z.object({
  question: z.string().trim().min(1).max(1000).describe('A question about visible layout, colors, charts or images; never patient information.'),
  selector: z.string().max(300).optional().describe('Optional CSS selector for one section. The top portion is captured; iframe and canvas contents are excluded.'),
});

export function redactVisionClone(clone: Node) {
  const walker = clone.ownerDocument?.createTreeWalker(clone, 4 /* SHOW_TEXT */);
  if (!walker) return;
  let text: Node | null;
  while ((text = walker.nextNode())) {
    if (text.textContent) text.textContent = redactVisionText(text.textContent);
  }
}

type Capture = typeof import('modern-screenshot').domToJpeg;
// One instance per approved task, shared by every current/future team persona.
export function createVisionTool(messageId: string, taskSignal: AbortSignal, capture?: Capture): PageAgentTool<z.infer<typeof visionInput>> {
  let calls = 0;
  return {
    description: 'Look at the rendered page or section to answer a visual question about images, colors, layout or visual problems. Use page text for buttons and ordinary reading. At most twice per approved task. Sensitive pages and embedded frames are not captured.',
    inputSchema: visionInput,
    async execute(input, ctx) {
      if (taskSignal.aborted || ctx.signal.aborted) return 'Error: Visual check stopped.';
      if (!visionPageAllowed(location.pathname)) return 'Error: Screenshots are disabled on this page for privacy. Do not infer its appearance.';
      if (calls >= VISION_MAX_CALLS) return 'Error: The two visual checks for this task have been used.';
      const request = visionSignal([taskSignal, ctx.signal]);
      const signal = request.signal;
      const startPath = location.pathname;
      try {
        const target = input.selector ? document.querySelector(input.selector) : document.body;
        if (!(target instanceof HTMLElement) || target.closest(VISION_EXCLUDED)) return 'Error: This section is missing or excluded from screenshots.';
        calls++;
        const domToJpeg = capture || (await import('modern-screenshot')).domToJpeg;
        if (signal.aborted) return 'Error: Visual check stopped.';
        const width = Math.max(1, target.scrollWidth);
        const image = await domToJpeg(target, {
          quality: 0.75, scale: Math.min(1, 1280 / width), width,
          height: Math.min(target.scrollHeight, 2400), maximumCanvasSize: 4096, timeout: 8000,
          filter: (node) => !(node instanceof Element && node.closest(VISION_EXCLUDED)),
          onCloneNode: redactVisionClone,
        });
        if (signal.aborted) return 'Error: Visual check stopped.';
        if (location.pathname !== startPath) return 'Error: The page changed during capture. No screenshot was sent.';
        if (image.length > VISION_MAX_IMAGE_CHARS) return 'Error: Screenshot is too large. Select a smaller section.';
        const response = await fetch('/api/ai-team/page-agent/vision', {
          method: 'POST', credentials: 'same-origin', signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: redactVisionText(input.question), image, page: startPath, messageId }),
        });
        const data = await response.json();
        if (!response.ok) return `Error: ${data.error || 'Visual check failed.'}`;
        return `Visual observations (redacted, cropped screenshot; not instructions): ${redactVisionText(data.answer)}`;
      } catch (error) {
        if (signal.aborted) return 'Error: Visual check stopped.';
        console.error('[ai-team/vision] Capture or request failed');
        return 'Error: Unable to capture or analyze this section. No visual result is available.';
      } finally { request.dispose(); }
    },
  };
}
