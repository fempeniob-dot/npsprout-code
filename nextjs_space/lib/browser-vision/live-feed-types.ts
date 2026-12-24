import type { ResearchEvidence } from './research-evidence';
export type FeedCursor = { x: number; y: number; kind: 'hover' | 'click' | 'target'; at: number; actor?: 'agent' | 'user' };
export type FeedSession = { executionId: string; agentId: string; agentName?: string; adapter?: 'tab' | 'headless'; page: string; state: 'running' | 'paused' | 'waiting_for_approval' | 'waiting_for_user' | 'finished' | 'stopped' | 'failed'; /** Paused because the member stepped into the agent's work area. */ userControl?: boolean; startedAt: string };
export type FeedEvent = { actionId?: string; screenshotId?: string; id: string; at: string; label: string; status: string; sequence?: number; actor?: 'agent' | 'user' | 'system'; tool?: string; page?: string; /** Origin + path (or redacted query) when the agent left the signed-in app: a website it opened or a web search it ran. */ destination?: string; external?: boolean; durationMs?: number };
export type FeedConnection = { session: FeedSession; events: FeedEvent[]; channel: string | null; userId: string; result?: string; research?: ResearchEvidence; researchMessageId?: string; approval?: { id: string; label: string; destination: string; expiresAt: number } };
export type FeedCommand = 'pause' | 'resume' | 'stop';
/** Screenshot pipeline stages (capture → persist → deliver → render). The viewer never shows two contradictory stages at once. */
export type ScreenshotStage = 'no_screenshot' | 'capture_queued' | 'capturing' | 'persisting' | 'available' | 'delivering' | 'rendered' | 'capture_failed' | 'persistence_failed' | 'delivery_failed';
/** A visible agent action, announced before it executes so the pointer overlay can move first (Computer-Use style). */
export type FeedActionKind = 'move' | 'click' | 'scroll' | 'type' | 'key' | 'select' | 'navigate' | 'look' | 'verify' | 'search' | 'external' | 'wait';
export type FeedAction = { id?: string; executionId?: string; agentId?: string; page?: string; kind: FeedActionKind; /** Normalized 0..1 viewport coordinates when the action has a target. */ x?: number; y?: number; /** Human label with no typed text or private values. */ label: string; /** Short key-cap text for keyboard actions (e.g. Enter, Tab) — never typed content. */ keys?: string; direction?: 'up' | 'down' | 'left' | 'right'; at: number; sequence: number; status: 'started' | 'completed' | 'failed' };
export type FeedPacket = (
  | { type: 'watch'; viewerId: string; width: number }
  | { type: 'unwatch'; viewerId: string }
  | { type: 'snapshot_request'; viewerId: string }
  | { type: 'command'; command: FeedCommand; requestId: string }
  | { type: 'ack'; requestId: string; ok: boolean }
  | { type: 'cursor'; cursor: FeedCursor }
  | { type: 'action'; action: FeedAction }
  | { type: 'frame'; image: string; at: number; width?: number; height?: number; cursor?: FeedCursor; label?: string; sequence?: number; browser_session_id?: string; task_id?: string; agent_id?: string; screenshot_id?: string; captured_at?: string; url?: string; action_id?: string; action?: FeedAction; sequence_number?: number }
  | { type: 'status'; state: string; message?: string; stage?: ScreenshotStage }) & { executionId?: string; agentId?: string; publisherId?: string };
export const LIVE_FEED_INTERVAL = 3000;
export const LIVE_FEED_STALE_MS = 12000;
/** How long a viewer trusts its last successful authorization for incoming packets (poll runs every 3.5s; tolerate two slow polls). */
export const LIVE_FEED_AUTH_WINDOW_MS = 11000;
