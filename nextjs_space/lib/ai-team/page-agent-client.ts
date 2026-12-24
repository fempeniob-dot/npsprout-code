'use client';
// Compatibility boundary: AVA uses exactly the same runner/skill as other agents.
export { runBrowserTask as runPageTask } from '@/lib/browser-vision/runtime';
export type { PageTaskActivity, PageTaskStep, PageTaskOutcome, PageTaskHandle } from '@/lib/browser-vision/runtime';
export { redact as maskSensitive } from '@/lib/browser-vision/policy';
