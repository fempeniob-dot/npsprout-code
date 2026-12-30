'use client';
import { runBrowserTask, type BrowserTaskArgs, type PageTaskHandle, type ActionApprovalDecision } from '@/lib/browser-vision/runtime';
import { FRAME_PROTOCOL, executionFramePath } from '@/lib/ai-team/execution-frame-protocol';
export { FRAME_PROTOCOL } from '@/lib/ai-team/execution-frame-protocol';
export type FrameTask = Pick<BrowserTaskArgs, 'task' | 'agentId' | 'messageId' | 'model' | 'maxSteps' | 'initialPath' | 'approvalMode'>;
let frameDocumentId: string | undefined;
/** Own document/DOM/mask per agent. Never execute against the parent chat document. */
export function attachExecutionFrame(navigate: (path: string) => void) {
  const id = new URLSearchParams(location.search).get('agent-execution');
  if (window.parent === window || !id) return null;
  const documentId = frameDocumentId ||= crypto.randomUUID();
  let handle: PageTaskHandle | null = null, started = false, humanControl = false;
  let answer: ((value: string) => void) | null = null;
  let approve: ((value: ActionApprovalDecision) => void) | null = null;
  const send = (type: string, data?: unknown) => window.parent.postMessage({ protocol: FRAME_PROTOCOL, id, type, data }, location.origin);
  const receive = (event: MessageEvent) => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.protocol !== FRAME_PROTOCOL || event.data.id !== id) return;
    const { type, data } = event.data;
    // Revoke keyboard input synchronously, before asynchronous resume/Stop work.
    if (['stop', 'resume', 'redirect'].includes(type) || (type === 'pause' && data !== 'member_control')) {
      humanControl = false;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    if (type === 'stop') { handle?.stop(); answer?.('Stop. The member cancelled.'); answer = null; approve?.('stop'); approve = null; }
    if (type === 'approval' && ['approve', 'skip', 'stop'].includes(data)) { approve?.(data); approve = null; }
    if (type === 'answer' && typeof data === 'string') { answer?.(data); answer = null; }
    if (type === 'redirect' && typeof data?.text === 'string' && typeof data?.requestId === 'string') {
      const requestId = data.requestId;
      if (!handle?.redirect) send('redirect-result', { requestId, error: 'The task is not available.' });
      else void handle.redirect(data.text).then(() => send('redirect-result', { requestId, ok: true })).catch(error => send('redirect-result', { requestId, error: error instanceof Error ? error.message : 'Correction failed; task stays paused.' }));
    }
    if (type === 'pause') handle?.pause(data === 'member_control' ? 'member_control' : 'user');
    if (type === 'resume') handle?.resume(data === 'continue' || data === 'reassess' ? data : 'plain');
    if (type !== 'start' || started || typeof data?.task !== 'string' || typeof data?.agentId !== 'string') return;
    started = true;
    const task = data as FrameTask;
    handle = runBrowserTask({ ...task, spotlight: false,
      navigate: async (path, signal) => {
        signal.throwIfAborted(); navigate(executionFramePath(path, id));
        const deadline = Date.now() + 15000;
        while (location.pathname !== path) {
          signal.throwIfAborted();
          if (Date.now() > deadline) throw new Error('The work area could not open that page.');
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        await new Promise(resolve => setTimeout(resolve, 500)); signal.throwIfAborted();
      },
      onActivity: activity => {
        if (activity.type === 'paused') humanControl = activity.by === 'member_control';
        if (activity.type === 'resumed') humanControl = false;
        send('activity', activity);
      },
      onAskUser: question => new Promise(resolve => { answer = resolve; send('question', question); }),
      onApproveAction: request => new Promise(resolve => { approve = resolve; send('approval-request', request); }),
    });
    void handle.done.then(result => { send('done', result); handle = null; });
  };
  const humanInput = (event: Event) => {
    if (!event.isTrusted) return;
    // Pointer-events alone does not revoke a previously focused input's keyboard access.
    // Synthetic agent events are unaffected; trusted input requires a visible takeover.
    if (!humanControl || window.frameElement?.getAttribute('aria-hidden') !== 'false') {
      event.preventDefault(); event.stopImmediatePropagation();
      return;
    }
    const key = event instanceof PointerEvent ? `pointer:${event.pointerId}` : event instanceof KeyboardEvent ? `key:${event.code}` : '';
    const kind = ['pointerdown','keydown'].includes(event.type) ? 'hold' : ['pointerup','pointercancel','keyup'].includes(event.type) ? 'release' : 'touch';
    send('human-input', { kind, key });
  };
  const inputs = ['pointerdown','pointerup','pointercancel','keydown','keyup','beforeinput','input','change','wheel'];
  inputs.forEach(type => document.addEventListener(type, humanInput, true));
  window.addEventListener('message', receive);
  send('ready', { documentId });
  return () => { inputs.forEach(type => document.removeEventListener(type, humanInput, true)); window.removeEventListener('message', receive); handle?.stop(); answer?.('Stop. The work area closed.'); approve?.('stop'); };
}
