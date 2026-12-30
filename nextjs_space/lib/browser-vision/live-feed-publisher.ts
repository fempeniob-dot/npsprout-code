'use client';
import { captureScreen, assertCapturePage, postJson, type BrowserContext } from './visionTool';
import { SENSITIVE_SELECTOR, redact } from './policy';
import { type FeedPacket, type FeedCommand, type FeedCursor, type FeedAction, type FeedActionKind, type ScreenshotStage } from './live-feed-types';

export type LiveFeedPublisher = {
  /** Capture the work area now (after every agent step). Resolves with true when a frame was published. */
  snapshot: (label?: string) => Promise<boolean>;
  /** Remember the element the agent is about to act on (pointer position for the next frame). */
  target: (el: HTMLElement) => void;
  /** Announce a visible action before/after it executes so viewers can animate the pointer and log it. */
  action: (input: { id?: string; kind: FeedActionKind; el?: HTMLElement | null; label: string; keys?: string; direction?: FeedAction['direction']; status?: FeedAction['status'] }) => FeedAction;
  status: (state: string, message?: string) => void;
  /** Consecutive capture failures since the last good frame. */
  failures: () => number;
  dispose: () => void;
};

const CAPTURE_ATTEMPTS = 2;
const noop: LiveFeedPublisher = { dispose: () => {}, status: () => {}, target: () => {}, failures: () => 0, snapshot: async () => false, action: (i) => ({ kind: i.kind, label: i.label, at: Date.now(), sequence: 0, status: i.status || 'started' }) };

/** Compatibility channel name; images are action-bound snapshots, never a timed feed. */
export function publishLiveFeed(args: { context: BrowserContext; agentId: string; userId: string; channel: string; captured?: (refs: {actionId?:string;screenshotId:string}) => Promise<void>; command: (command: FeedCommand) => Promise<void> }): LiveFeedPublisher {
  if (typeof BroadcastChannel === 'undefined') return noop;
  const channel = new BroadcastChannel(args.channel);
  const publisherId = crypto.randomUUID();
  let currentAction: FeedAction | undefined;
  let cursor: FeedCursor | undefined;
  let latest: Extract<FeedPacket, {type:'frame'}> | undefined;
  let latestPage = '', revision = 0, actionSeq = 0, consecutiveFailures = 0, disposed = false;
  let queue: Promise<boolean> = Promise.resolve(false);
  const viewers = new Map<string, { seen: number; revision: number }>();
  const abort = new AbortController();
  const send = (packet: FeedPacket) => { if (!disposed) channel.postMessage({ ...packet, executionId: args.context.executionId, agentId: args.agentId, publisherId }); };
  const stage = (s: ScreenshotStage, message?: string) => send({ type:'status', state: s === 'capture_failed' ? 'capture_failed' : 'capturing', stage: s, message });
  const authorize = async () => {
    assertCapturePage(args.context.page);
    const d = await postJson('/api/agent/live-feed', { executionId: args.context.executionId, agentId: args.agentId, viewerPage: location.pathname, mode: 'publisher' }, abort.signal);
    if (d.userId !== args.userId || d.channel !== args.channel) throw new Error('Session authorization changed');
  };
  const point = (el?: HTMLElement | null) => {
    if (!el || !el.isConnected || el.closest(SENSITIVE_SELECTOR)) return undefined;
    const box = el.getBoundingClientRect(); const x = (box.x + box.width / 2) / innerWidth, y = (box.y + box.height / 2) / innerHeight;
    if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
    return { x, y };
  };
  const snapshot = (label = 'Current work area') => {
    queue = queue.then(async () => {
      if (disposed) return false;
      stage('capture_queued');
      let lastError: unknown;
      for (let attempt = 1; attempt <= CAPTURE_ATTEMPTS && !disposed; attempt++) {
        try {
          await authorize();
          stage('capturing');
          const page = location.pathname, capturedAction = currentAction;
          const frame = await captureScreen({ question: '', reason: '', scope: 'viewport' }, abort.signal, { maxDimension: 640, quality: 0.55, privateFeed: true });
          await authorize();
          if (disposed || page !== location.pathname || capturedAction !== currentAction) { stage('capture_failed', 'The work area changed during capture; the previous screenshot may be stale.'); return false; }
          const at = Date.now();
          latest = { type:'frame', image:frame.image, at, width:frame.width, height:frame.height, cursor, label, sequence:++revision, sequence_number:revision, browser_session_id:args.context.executionId, task_id:args.context.executionId, agent_id:args.agentId, publisherId, screenshot_id:crypto.randomUUID(), captured_at:new Date(at).toISOString(), url:page, action_id:capturedAction?.id, action:capturedAction };
          latestPage = page; consecutiveFailures = 0;
          send(latest);
          for (const v of viewers.values()) v.revision = revision;
          try { await args.captured?.({actionId:capturedAction?.id,screenshotId:latest.screenshot_id!}); }
          catch { send({type:'status',state:'history_unavailable',message:'Screenshot displayed; its history reference could not be saved. No action was repeated.'}); }
          return true;
        } catch (error) {
          lastError = error;
          const authorization = error instanceof Error && /protected|authorization|different page/i.test(error.message);
          if (authorization) { latest = undefined; send({type:'status',state:'unavailable',message:'Blocked — screenshot access or the approved page changed.'}); break; }
          if (attempt < CAPTURE_ATTEMPTS) await new Promise(r => setTimeout(r, 400));
        }
      }
      if (disposed) return false;
      consecutiveFailures++;
      console.error('[agent-screenshot] Capture failed; the last good screenshot stays visible.', lastError instanceof Error ? lastError.name : 'UnknownError');
      // The previous good frame stays on screen (marked stale by the viewer); only authorization loss withholds it.
      if (!latest) send({ type:'status', state:'unavailable', stage:'capture_failed', message:'Screenshot unavailable: the work area is protected, moved, or could not be captured. No substitute image is shown.' });
      else stage('capture_failed', 'The newest screenshot could not be captured; showing the previous one.');
      return false;
    });
    return queue;
  };
  const commands = new Set<string>();
  channel.onmessage = async ({ data: d }: MessageEvent<FeedPacket>) => {
    if (!d || disposed || d.executionId !== args.context.executionId || d.agentId !== args.agentId) return;
    if (d.type === 'watch' && typeof d.viewerId === 'string' && Number.isFinite(d.width)) {
      for (const [id,v] of viewers) if(Date.now()-v.seen>10000)viewers.delete(id);
      const viewer = viewers.get(d.viewerId) || {seen:0,revision:0}; viewer.seen=Date.now(); viewers.set(d.viewerId,viewer);
      // Heartbeats authorize delivery of the cached image; they never create images.
      try {
        await authorize();
        if(latest && viewer.revision!==revision && latestPage===location.pathname){send(latest);viewer.revision=revision;}
        send({type:'status',state:'connected'});
      } catch { latest=undefined;send({type:'status',state:'unavailable',message:'Blocked — screenshot access or the approved page changed.'}); }
    } else if (d.type === 'unwatch') viewers.delete(d.viewerId);
    else if (d.type === 'snapshot_request' && viewers.has(d.viewerId)) void snapshot('Requested screenshot');
    else if (d.type === 'command' && ['pause', 'resume', 'stop'].includes(d.command) && !commands.has(d.requestId)) {
      commands.add(d.requestId); if (commands.size > 100) commands.delete(commands.values().next().value!);
      try { await authorize(); await args.command(d.command); send({ type:'ack', requestId:d.requestId, ok:true }); }
      catch { send({ type:'ack', requestId:d.requestId, ok:false }); }
    }
  };
  return {
    snapshot,
    target: (el: HTMLElement) => { const p = point(el); if (p) cursor = { ...p, kind:'target', at:Date.now() }; },
    action: ({ id, kind, el, label, keys, direction, status = 'started' }) => {
      const p = point(el);
      const previous = id && currentAction?.id === id ? currentAction : undefined;
      const action: FeedAction = { id: id || crypto.randomUUID(), executionId:args.context.executionId, agentId:args.agentId, page:location.pathname, kind, x: p?.x, y: p?.y, label:redact(label), keys, direction, at: Date.now(), sequence: previous?.sequence ?? ++actionSeq, status };
      currentAction = action;
      cursor = p ? { ...p, kind: kind === 'click' || kind === 'select' ? 'click' : 'target', at: action.at, actor: 'agent' } : undefined;
      send({ type:'action', action });
      return action;
    },
    status: (state: string, message?: string) => send({ type:'status', state, message }),
    failures: () => consecutiveFailures,
    dispose: () => { send({type:'status',state:'ended'}); disposed=true; latest=undefined; abort.abort(); viewers.clear(); channel.close(); },
  };
}
