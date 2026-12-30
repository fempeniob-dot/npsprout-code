'use client';
import { tool, type PageAgentCore } from '@page-agent/core';
import { z } from 'zod/v4';
import { browserVisionSkill } from './skill';
import { allowedPage, normalizeAppPath, SENSITIVE_SELECTOR, redact, hasSensitiveRequest, websiteEditorPage } from './policy';
import { getPagePlaybook } from './page-playbooks';
import { createBuilderAgentTools, type BuilderToolState } from './builder-agent-tools';
import { SpotlightCursor } from './spotlight-cursor';
import { createVisionTool, postJson, assertCapturePage, type BrowserContext } from './visionTool';
import { publishLiveFeed, type LiveFeedPublisher } from './live-feed-publisher';
import type { FeedActionKind } from './live-feed-types';
import { ExecutionControl } from './execution-control';
import { WEBSITE_CONFLICT_EVENT, WEBSITE_CONFLICT_NOTE, websiteConflictAt } from '@/lib/visual-builder/work-conflict';
import { readApiResponse } from '@/lib/api-response';
import { checkDom, DOM_CHECK_SCHEMA, installCompletion, type Completion } from './completion';
import { toolFailed, type TaskOutcomeStatus } from './task-outcome';
import type { ApprovalMode } from '@/lib/ai-team/execution-policy';
import { isolatedTeamTask } from '@/lib/ai-team/execution-placement';

/** Visible-action kinds for tools that are not pointer actions. */
const TOOL_ACTION_KIND: Record<string, { kind: FeedActionKind; label: string }> = {
  finish_task: { kind: 'verify', label: 'Checking task completion' },
  look_at_screen: { kind: 'look', label: 'Looking at the screen' },
  verify_action: { kind: 'verify', label: 'Verifying the result' },
  get_page_errors: { kind: 'verify', label: 'Checking page errors' },
  wait: { kind: 'wait', label: 'Waiting for the page' },
  ask_user: { kind: 'wait', label: 'Asking you a question' },
};

const POINTER_TOOLS = ['click_element_by_index', 'input_text', 'select_dropdown_option', 'scroll', 'scroll_horizontally'];
const MUTATING_TOOLS = new Set(['click_element_by_index', 'input_text', 'select_dropdown_option']);
const CONSEQUENTIAL_RE = /\b(pay|buy|purchase|checkout|delete account|delete permanently|unsubscribe|send email|send message|send outreach|publish|republish|go live|sign out|log out)\b/i;
const HARD_BLOCK_RE = /\b(password|billing|card number|cvv|ssn|patient record|medical record)\b/i;

/** Pause the task after this many consecutive screenshot failures (the member can resume). */
const MAX_CAPTURE_FAILURES = 3;
const MAX_ERROR_BUFFER = 20;

export type ActionApprovalDecision = 'approve' | 'skip' | 'stop';
export type ActionApprovalRequest = {
  tool: string;
  label: string;
  reason: string;
  consequential: boolean;
};

export type PageTaskActivity =
  | { type: 'session'; executionId: string }
  | { type: 'thinking' | 'retrying' }
  | { type: 'executing'; tool: string; input: string }
  | { type: 'executed'; tool: string; input: string; output: string; ok: boolean }
  | { type: 'error'; message: string }
  | { type: 'page'; page: string }
  | { type: 'paused'; by: 'user' | 'member_control'; reason?: string }
  | { type: 'resumed'; mode: 'continue' | 'reassess' | 'plain' };

export type PageTaskStep = { tool: string; input?: string; output?: string; ok?: boolean };
export type PageTaskOutcome = { success: boolean; summary: string; steps: PageTaskStep[]; stopped: boolean; status?: TaskOutcomeStatus };
export type PageTaskHandle = {
  done: Promise<PageTaskOutcome>;
  stop: () => void;
  pause: (by?: 'user' | 'member_control') => void;
  resume: (mode?: 'continue' | 'reassess' | 'plain') => void;
  redirect?: (text: string) => Promise<void>;
};

const RESUME_NOTES: Record<'continue' | 'reassess' | 'plain', string> = {
  continue:
    "The paused action was not executed. The member stepped in and edited this page themselves while you waited. Their changes take priority: a fresh page inspection completed; keep every change they made, do not undo or overwrite it, and continue only with what still remains of the task using the new page state.",
  reassess:
    "The paused action was not executed. The member stepped in and changed this page, then asked you to reassess. A fresh page inspection completed: compare the current page with the original task, state in one sentence what changed and what still remains, preserve the member's edits, then continue with the updated plan.",
  plain: 'The paused action was not executed. A fresh page inspection completed; select the action again using the new state.',
};

export type BrowserTaskArgs = {
  task: string;
  agentId: string;
  messageId?: string;
  model?: string;
  maxSteps?: number;
  initialPath?: string;
  approvalMode?: ApprovalMode;
  /** Run directly on the live visible current page with SpotlightCursor (default true). */
  spotlight?: boolean;
  navigate?: (path: string, signal: AbortSignal) => Promise<void>;
  onActivity?: (a: PageTaskActivity) => void;
  onAskUser?: (q: string) => Promise<string>;
  onApproveAction?: (req: ActionApprovalRequest) => Promise<ActionApprovalDecision>;
};

let active = false;

/** Normalize text for reliable input_text verification across inputs & contenteditable editors. */
function normalizeText(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

/** Capture redacted console errors, unhandled rejections, and >=400 same-origin fetches. */
function attachErrorBuffer() {
  const entries: Array<{ kind: string; detail: string; at: string }> = [];
  const push = (kind: string, detail: string) => {
    entries.push({ kind, detail: redact(detail).slice(0, 220), at: new Date().toISOString() });
    if (entries.length > MAX_ERROR_BUFFER) entries.shift();
  };

  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    try {
      push('console.error', args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '));
    } catch {
      /* ignore */
    }
    return origConsoleError.apply(console, args as any);
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    push('unhandledrejection', ev.reason instanceof Error ? ev.reason.message : String(ev.reason));
  };
  window.addEventListener('unhandledrejection', onRejection);

  const origFetch = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await origFetch.call(window, input, init);
    try {
      if (res.status >= 400) {
        const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const parsed = new URL(rawUrl, window.location.origin);
        if (parsed.origin === window.location.origin) {
          push('fetch_error', `${res.status} ${init?.method || 'GET'} ${parsed.pathname}`);
        }
      }
    } catch {
      /* ignore */
    }
    return res;
  };

  return {
    read: () => [...entries],
    dispose: () => {
      console.error = origConsoleError;
      window.fetch = origFetch;
      window.removeEventListener('unhandledrejection', onRejection);
    },
  };
}

export function runBrowserTask(args: BrowserTaskArgs): PageTaskHandle {
  // Fail before navigation, captures, input listeners or model calls if a caller bypasses placement.
  if (isolatedTeamTask(args) && (window.parent === window || !new URLSearchParams(location.search).get('agent-execution'))) {
    return { done: Promise.resolve({ success: false, status: 'blocked', summary: 'This agent requires its assigned work area. Main-page execution was blocked.', steps: [], stopped: false }), stop() {}, pause() {}, resume() {} };
  }
  const abort = new AbortController();
  const spotlight = args.spotlight !== false ? new SpotlightCursor() : null;
  const approvalMode: ApprovalMode = args.approvalMode || 'AUTO';
  const errorBuffer = attachErrorBuffer();

  let agent: PageAgentCore | undefined;
  let controller: any;
  let context: BrowserContext | undefined;
  let queue = Promise.resolve();
  let edited = false;
  let completion: Completion | undefined;
  const steps: PageTaskStep[] = [];
  const ignored = new Map<Element, string | null>();
  let observer: MutationObserver | undefined;
  let publisher: LiveFeedPublisher | undefined;
  let ready!: () => void;
  const initialized = new Promise<void>(resolve => { ready = resolve; });
  let correction = '';
  let ended = false;
  let pauseTask: (by?: 'user' | 'member_control') => Promise<void> = async (by) => {
    controls.pause();
    await initialized;
    if (!abort.signal.aborted && !ended) await pauseTask(by);
  };
  let resumeTask: (mode?: 'continue' | 'reassess' | 'plain') => Promise<void> = async () => {};

  const controls = new ExecutionControl(abort.signal, async () => {
    guard();
    protect();
    await controller.getBrowserState();
    await log('inspecting', 'page_task');
  });

  const guard = () => {
    abort.signal.throwIfAborted();
    assertCapturePage(context?.page || location.pathname);
  };

  const privateSelector = () => SENSITIVE_SELECTOR.replace(', [role="dialog"], [role="menu"]', '');
  const protect = () => {
    document.querySelectorAll(privateSelector()).forEach((el) => {
      if (!ignored.has(el)) {
        ignored.set(el, el.getAttribute('data-page-agent-ignore'));
        el.setAttribute('data-page-agent-ignore', 'true');
      }
    });
  };

  const log = (event: string, name: string, durationMs = 0, refs: {actionId?:string;screenshotId?:string} = {}) => {
    const work = async () => {
      if (!context) return;
      const r = await fetch('/api/agent/execution', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...context, agentId: args.agentId, event, tool: name, durationMs, ...refs }),
      });
      if (!r.ok) throw new Error('Activity could not be recorded.');
      window.dispatchEvent(new Event('np:browser-activity'));
    };
    queue = queue.then(work);
    return queue;
  };

  const navigate = async (raw: string) => {
    guard();
    const url = new URL(raw, location.origin);
    url.pathname = normalizeAppPath(url.pathname);
    if (url.origin !== location.origin || !allowedPage(url.pathname) || url.search || url.hash || !args.navigate) {
      throw new Error('This destination cannot be controlled in this app.');
    }
    if (url.pathname === location.pathname) return 'Already on this page.';
    await queue;
    const r = await fetch('/api/agent/execution', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...context, agentId: args.agentId, event: 'navigate', destination: url.pathname }),
      signal: abort.signal,
    });
    await readApiResponse(r);
    abort.signal.throwIfAborted();
    spotlight?.status(`Opening ${url.pathname}…`);
    const navigationAction = publisher?.action({ kind: 'navigate', label: 'Opening ' + url.pathname });
    try {
      await args.navigate(url.pathname, abort.signal);
      context!.page = url.pathname;
      guard(); protect();
    } catch (error) {
      publisher?.action({id:navigationAction?.id,kind:'navigate',label:'Navigation failed',status:'failed'});
      throw error;
    }
    publisher?.action({ id:navigationAction?.id, kind: 'navigate', label: 'Opened ' + url.pathname, status: 'completed' });
    args.onActivity?.({ type: 'page', page: url.pathname });
    await log('inspecting', 'navigate');
    return 'Opened ' + url.pathname + '. Inspect the new page before acting.';
  };

  // Autosave can settle between model steps. Revoke future input synchronously;
  // the existing pause controller waits for any current tool before acknowledgement.
  let sharedConflict = false;
  const onConflict = () => {
    if (ended || abort.signal.aborted || !websiteConflictAt(location.pathname)) return;
    sharedConflict = true;
    void pauseTask('user').catch(error => { if (!abort.signal.aborted) console.error('[agent/draft-conflict]', error); });
  };
  const done = (async (): Promise<PageTaskOutcome> => {
    if (active) return { success: false, summary: 'Another browser task is running. Stop it first.', steps, stopped: false };
    active = true;
    try {
      window.addEventListener(WEBSITE_CONFLICT_EVENT, onConflict);
      const currentPath = normalizeAppPath(location.pathname);
      const requestedPath = args.initialPath ? normalizeAppPath(args.initialPath) : undefined;
      const alreadyInsideRequested =
        Boolean(requestedPath) &&
        (currentPath === requestedPath || currentPath.startsWith(requestedPath + '/'));
      if (requestedPath && !alreadyInsideRequested && args.navigate) {
        spotlight?.status(`Opening ${requestedPath}…`);
        await args.navigate(requestedPath, abort.signal);
      }
      guard();
      const started = await postJson(
        '/api/agent/execution',
        { approved: true, task: args.task, agentId: args.agentId, messageId: args.messageId, page: normalizeAppPath(location.pathname) },
        abort.signal
      );
      context = { executionId: started.executionId, page: normalizeAppPath(location.pathname), maxScreenshots: started.maxScreenshots };
      guard();
      args.onActivity?.({ type: 'session', executionId: started.executionId });
      args.onActivity?.({ type: 'page', page: normalizeAppPath(location.pathname) });

      const [{ PageAgentCore }, { PageController }] = await Promise.all([
        import('@page-agent/core'),
        import('@page-agent/page-controller'),
      ]);

      protect();
      observer = new MutationObserver(protect);
      observer.observe(document.body, { childList: true, subtree: true });

      controller = new PageController({
        enableMask: false, // We show our own crisp SpotlightCursor directly on the visible page!
        interactiveBlacklist: [() => document.querySelector('[data-concierge-widget]') || document.createElement('div')],
      });

      const playbook = getPagePlaybook(context.page);
      const playbookText = playbook
        ? `\nCURRENT SCREEN PLAYBOOK (${playbook.label}): ${playbook.instructions}`
        : '';

      const builderState: BuilderToolState = { needsReview: new Set() };
      agent = new PageAgentCore({
        baseURL: '/api/agent/llm',
        model: args.model || 'default',
        apiKey: 'session',
        pageController: controller,
        maxSteps: args.maxSteps ?? 35,
        stepDelay: 0.35,
        language: 'en-US',
        maxRetries: 1,
        customFetch: async (_url, init) => {
          guard();
          await queue;
          return fetch('/api/agent/llm', {
            ...init,
            credentials: 'same-origin',
            headers: {
              ...init?.headers,
              'x-browser-execution': context!.executionId,
              'x-browser-page': context!.page,
            },
            signal: abort.signal,
          });
        },
        instructions: {
          system:
            started.instructions +
            '\n' +
            browserVisionSkill.instructions +
            playbookText +
            '\nOperate the signed-in app interface continuously and visibly until the ENTIRE task is finished — do NOT stop early or ask permission for routine clicks, navigation, or draft edits. Only call ask_user or stop if the task is impossible, hits a hard boundary (pay/delete account/login), or fails after 3 retries. Website edits MUST stay in the visual builder (/website-builder/{id}/stage), never the basic editor. Publish/send controls use the built-in exact-action approval gate; when publishing was requested, proceed through that gate and do not treat approval as a completed publication. Use navigate_app for approved in-app routes; it preserves this task across pages. Do not read or interact with ignored assistant panels or iframes. If an action fails, call get_page_errors to diagnose before retrying. Verify saved state after draft edits. Use finish_task to report completed with observable checks, or blocked/failed only when truly stuck. Use no raw JavaScript.',
        },
        transformPageContent: (content) => redact(content, context?.page),
        onBeforeStep: async () => {
          await controls.boundary();
          guard();
          protect();
        },
        customTools: {
          ...(args.agentId === 'team-webster' || websiteEditorPage(context.page)
            ? createBuilderAgentTools({
                readOnly: Boolean(started.readOnly),
                page: () => { guard(); return context!.page; },
                before: async (name, label) => {
                  spotlight?.status(label);
                  if (approvalMode === 'MANUAL') {
                    if (!args.onApproveAction) throw new Error(`This action ("${label}") requires the member.`);
                    await log('waiting', name);
                    const decision = await Promise.race([
                      args.onApproveAction({ tool: name, label, consequential: false, reason: `Manual approve mode: confirm ${label.toLowerCase()}.` }),
                      new Promise<ActionApprovalDecision>((_, reject) => abort.signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true })),
                    ]);
                    if (decision === 'stop') { abort.abort(); throw new Error('Stopped by you.'); }
                    guard();
                    if (decision === 'skip') return false;
                  }
                  return true;
                },
                saved: async (name) => { edited = true; await log('verified', name); guard(); },
                look: async (review) => { spotlight?.status(`Looking at the page on a ${review.device === 'phone' ? 'phone' : 'computer'}`); const seen = await postJson('/api/agent/vision', { executionId: context!.executionId, page: context!.page, scope: 'website', question: review.sections.join(', ').slice(0, 900), reason: `${review.device}: ${review.name}`.slice(0, 200), image: review.image }, abort.signal); guard(); return seen.look; },
              }, builderState)
            : {}),
          navigate_app: tool({
            description:
              'Navigate inside the signed-in NP Sprout app without losing this task. Use a permitted path like /website-builder or /practice-info. Never external URLs.',
            inputSchema: z.object({ path: z.string().max(300) }),
            execute: async ({ path }) => navigate(path),
          }),
          look_at_screen: createVisionTool(context),
          get_page_errors: tool({
            description:
              'Read recent redacted console errors, unhandled rejections, and failed same-origin fetch requests (>=400) to diagnose why an action or save did not work.',
            inputSchema: z.object({}),
            execute: async () => {
              const errs = errorBuffer.read();
              return errs.length
                ? JSON.stringify(errs.slice(-10))
                : 'No recent console or API errors recorded.';
            },
          }),
          verify_action: tool({
            description:
              'Verify an actual resulting state using a standard browser CSS selector, e.g. input[aria-label="Website name"] or [role="status"]. Never use Playwright text= or :has-text() selectors.',
            inputSchema: DOM_CHECK_SCHEMA,
            execute: async (input) => {
              guard();
              await log('verifying', 'verify_action');
              const result = await checkDom(input, abort.signal, privateSelector());
              await log(result.ok ? 'verified' : 'failed', 'verify_action');
              return result.ok ? 'Verified expected DOM state.' : 'Verification failed: ' + result.reason;
            },
          }),
        },
      });

      installCompletion(agent, {
        hasEdits: () => edited,
        pending: () => builderState.needsReview.size ? `You built a page but did not look at it yet. Call review_page for ${[...builderState.needsReview].join(' and ')}, fix what it finds, then finish.` : '',
        check: async (input) => {
          guard();
          await log('verifying', 'verify_action');
          const result = await checkDom(input, abort.signal, privateSelector());
          guard();
          await log(result.ok ? 'verified' : 'failed', 'verify_action');
          return result;
        },
        finish: (result) => {
          completion = result;
        },
      });

      // Validate target element & return metadata instead of blindly throwing on consequential clicks.
      const inspectTarget = (index: number) => {
        const el = (controller as { selectorMap: Map<number, { ref: HTMLElement }> }).selectorMap?.get(index)?.ref;
        if (!el || !el.isConnected || el.closest(privateSelector())) {
          throw new Error('Missing or protected target.');
        }
        if (el.ownerDocument !== document) throw new Error('Frame interaction is disabled.');
        const label = redact(
          [
            el.textContent,
            el.getAttribute('aria-label'),
            el.getAttribute('title'),
            el.getAttribute('name'),
            el.getAttribute('id'),
          ]
            .filter(Boolean)
            .join(' ')
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 100);

        // A Layers row only selects an item; its label is website copy, not an action.
        const layerRow = websiteEditorPage(location.pathname) && Boolean(el.closest('.vb-layers'));
        if (!layerRow && HARD_BLOCK_RE.test(label)) {
          throw new Error('Sensitive credential, billing, or patient-record fields require the member.');
        }

        const isSubmitBtn =
          !location.pathname.startsWith('/website-builder') &&
          Boolean(el.closest('form')) &&
          el.matches('button:not([type="button"]),input[type="submit"]') &&
          !/\b(save|search|filter|apply|update|next|continue|preview|done)\b/i.test(label);

        const opensVisualPublishReview = /^\/website-builder\/[A-Za-z0-9_-]+\/stage$/.test(location.pathname) && !el.closest('[role="dialog"]') && el.textContent?.trim() === 'Publish';
        const consequential = (!layerRow && !opensVisualPublishReview && CONSEQUENTIAL_RE.test(label)) || isSubmitBtn;
        const a = el.closest('a');
        const target = el.getAttribute('formtarget') || a?.getAttribute('target') || el.closest('form')?.getAttribute('target');
        if (target && target.toLowerCase() !== '_self') throw new Error('Actions must remain inside this agent’s assigned work area.');
        if (a?.href && (new URL(a.href).origin !== location.origin || !allowedPage(new URL(a.href).pathname))) {
          throw new Error('This link is outside the permitted app screens.');
        }
        return { el, label: label || el.tagName.toLowerCase(), consequential };
      };

      for (const name of ['click_element_by_index', 'input_text', 'select_dropdown_option', 'scroll', 'scroll_horizontally']) {
        const original = agent.tools.get(name);
        if (!original) continue;
        if (started.readOnly && ['click_element_by_index', 'input_text', 'select_dropdown_option'].includes(name)) {
          agent.tools.delete(name);
          continue;
        }
        agent.tools.set(name, {
          ...original,
          execute: async function (input: any, ctx) {
            guard();
            const before = Date.now();
            let targetInfo: { el: HTMLElement; label: string; consequential: boolean } | undefined;
            if (typeof input.index === 'number') targetInfo = inspectTarget(input.index);
            const el = targetInfo?.el;

            if (['input_text', 'select_dropdown_option'].includes(name) && hasSensitiveRequest(String(input.text || ''), context?.page)) {
              throw new Error('Sensitive text cannot be entered by the agent.');
            }

            // Glide SpotlightCursor right onto the target BEFORE approval/execution!
            const kind: FeedActionKind =
              name === 'click_element_by_index'
                ? 'click'
                : name === 'input_text'
                ? 'type'
                : name === 'select_dropdown_option'
                ? 'select'
                : 'scroll';
            const direction =
              name === 'scroll'
                ? input.down === false
                  ? 'up'
                  : 'down'
                : name === 'scroll_horizontally'
                ? input.right === false
                  ? 'left'
                  : 'right'
                : undefined;
            const actionLabel =
              kind === 'click'
                ? `Clicking "${targetInfo?.label || 'control'}"`
                : kind === 'type'
                ? `Typing into "${targetInfo?.label || 'field'}"`
                : kind === 'select'
                ? `Choosing option on "${targetInfo?.label || 'dropdown'}"`
                : `Scrolling ${direction}`;

            // Layered Approval Gate: Manual mode OR consequential action -> inline Pause card!
            const needsConsequentialGate = Boolean(targetInfo?.consequential && MUTATING_TOOLS.has(name));
            const needsManualGate = approvalMode === 'MANUAL' && MUTATING_TOOLS.has(name);

            if (needsConsequentialGate || needsManualGate) {
              if (el) await spotlight?.moveTo(el, needsConsequentialGate ? 'Approval needed' : actionLabel, 'warn');
              if (!args.onApproveAction) {
                throw new Error(`This consequential action ("${targetInfo?.label || name}") requires the member.`);
              }
              await log('waiting', name);
              const decision = await Promise.race([
                args.onApproveAction({
                  tool: name,
                  label: targetInfo?.label || name,
                  consequential: needsConsequentialGate,
                  reason: needsConsequentialGate
                    ? `This looks like a consequential action ("${targetInfo?.label}"). Confirm before proceeding.`
                    : `Manual approve mode: confirm ${actionLabel.toLowerCase()}.`,
                }),
                new Promise<ActionApprovalDecision>((_, reject) =>
                  abort.signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true })
                ),
              ]);
              if (decision === 'stop') {
                abort.abort();
                throw new Error('Stopped by you.');
              }
              if (decision === 'skip') {
                spotlight?.status('Skipped', 'warn');
                spotlight?.fadeLater(900);
                return `The member skipped this step ("${targetInfo?.label || name}"). Do not retry it; continue with another step or finish.`;
              }
            }

            if (el) {
              await spotlight?.moveTo(el, actionLabel, 'normal');
              publisher?.target(el);
            }
            await log(name === 'click_element_by_index' ? 'identified' : name === 'input_text' ? 'verifying' : 'scrolled', name);
            if (name === 'click_element_by_index') {
              await log('clicking', name);
              if (el) spotlight?.ripple(el);
            }

            const visibleAction = publisher?.action({
              kind,
              el,
              label: actionLabel,
              direction,
              keys: kind === 'type' ? 'Text (hidden)' : undefined,
            });
            const settle = (status: 'completed' | 'failed') => {
              publisher?.action({
                id: visibleAction?.id,
                kind,
                el,
                label: status === 'completed' ? `${actionLabel} ✓` : `${actionLabel} failed`,
                direction,
                status,
              });
              spotlight?.status(status === 'completed' ? `${actionLabel} ✓` : `${actionLabel} failed`, status === 'completed' ? 'normal' : 'error');
              spotlight?.fadeLater(1400);
            };

            const destination = el?.closest('[data-agent-navigation]')?.getAttribute('data-agent-navigation');
            if (name === 'click_element_by_index' && destination) {
              settle('completed');
              return navigate(destination);
            }
            const link = el?.closest('a');
            if (name === 'click_element_by_index' && link?.href && new URL(link.href).pathname !== context!.page) {
              settle('completed');
              return navigate(link.href);
            }

            let result: string;
            try {
              result = await original.execute.call(this, input, ctx);
              guard();
            } catch (e) {
              settle('failed');
              throw e;
            }

            if (name === 'input_text') {
              edited = true;
              const expected = normalizeText(input.text);
              const actual = !el
                ? ''
                : el.isContentEditable
                ? normalizeText(el.innerText || el.textContent)
                : 'value' in el
                ? normalizeText((el as HTMLInputElement | HTMLTextAreaElement).value)
                : '';
              const ok = Boolean(el) && actual === expected;
              await log(ok ? 'typed' : 'failed', name, Date.now() - before);
              if (ok) await log('verified', 'verify_action');
              settle(ok ? 'completed' : 'failed');
              if (!ok) return 'Input verification failed. Inspect the field value or call get_page_errors.';
            } else {
              if (name === 'select_dropdown_option') {
                edited = true;
                await log('selected', name, Date.now() - before);
              }
              settle('completed');
            }
            return result;
          },
        });
      }

      if (started.readOnly) agent.tools.delete('navigate_app');
      agent.tools.delete('execute_javascript');

      // Pause every tool boundary cleanly (including vision/done).
      for (const [name, original] of agent.tools) {
        agent.tools.set(name, {
          ...original,
          execute: async function (input: any, ctx) {
            const reinspected = await controls.boundary();
            // onBeforeStep may already have inspected; the correction still has to
            // reach the planner before any newly proposed tool can act.
            const resumeNote = controls.takeNote();
            if (reinspected || resumeNote) return resumeNote || RESUME_NOTES.plain;
            guard();
            // Reserve this action synchronously; takeover waits for its settlement.
            if (controls.isPaused) return RESUME_NOTES.plain;
            controls.enter();
            const announce = POINTER_TOOLS.includes(name) ? undefined : TOOL_ACTION_KIND[name];
            const visibleAction = announce ? publisher?.action({ kind: announce.kind, label: announce.label }) : undefined;
            let failed = false;
            try {
              const result = await original.execute.call(this, input, ctx);
              failed = toolFailed(result);
              return result;
            } catch (e) {
              failed = true;
              throw e;
            } finally {
              controls.leave();
              if (announce) {
                publisher?.action({
                  id: visibleAction?.id,
                  kind: announce.kind,
                  label: announce.label,
                  status: failed ? 'failed' : 'completed',
                });
              }
              if (publisher && !abort.signal.aborted && !completion) {
                await publisher.snapshot('After agent step');
                if (publisher.failures() >= MAX_CAPTURE_FAILURES && !controls.isPaused) {
                  await pauseTask('user');
                  publisher.status(
                    'paused',
                    `Paused: the page could not be captured ${MAX_CAPTURE_FAILURES} times in a row. Resume when ready.`
                  );
                }
              }
            }
          },
        });
      }

      pauseTask = async (by) => {
        controls.pause();
        const version = controls.version;
        await controls.whenIdle();
        if (!controls.isPaused || version !== controls.version) return;
        spotlight?.status(by === 'member_control' ? 'Yielded to you' : 'Paused', 'warn');
        if (by === 'member_control') {
          await log('user_intervention', 'page_task');
          await log('yielded', 'page_task');
        } else {
          await log('paused', 'page_task');
        }
        if (abort.signal.aborted || !controls.isPaused || version !== controls.version) return;
        publisher?.status('paused');
        void publisher?.snapshot('Paused work area');
        args.onActivity?.({ type: 'paused', by: by || 'user', ...(by !== 'member_control' && sharedConflict ? { reason: WEBSITE_CONFLICT_NOTE } : {}) });
      };

      resumeTask = async (mode) => {
        if (!controls.isPaused) return;
        if (websiteConflictAt(location.pathname)) {
          args.onActivity?.({ type: 'paused', by: 'user', reason: WEBSITE_CONFLICT_NOTE });
          return;
        }
        const version = controls.version;
        await controls.whenIdle();
        guard();
        spotlight?.status('Resuming…', 'normal');
        if (mode === 'continue' || mode === 'reassess') {
          await log('user_resumed', 'page_task');
          await log('reassessing', 'page_task');
        } else {
          await log('resumed', 'page_task');
        }
        guard();
        if (version !== controls.version) return;
        controls.resume(RESUME_NOTES[mode || 'plain'] + (sharedConflict ? '\nA concurrent website save changed the shared draft. The latest draft has been loaded; preserve the other editor’s changes. Replan your remaining edits from the fresh inspection, never replay the stale document.' : '') + (correction ? '\nMember correction for this task (not action approval): ' + correction : ''));
        correction = ''; sharedConflict = false;
        publisher?.status('running');
        args.onActivity?.({ type: 'resumed', mode: mode || 'plain' });
      };

      ready();
      onConflict();

      // Direct live-page mode (Spotlight Cursor) does NOT spin up a separate "work area"
      // screenshot feed or pause on capture failures — the member watches the real page live!
      if (!spotlight) {
        publisher = publishLiveFeed({
          captured: refs => log('captured','page_task',0,refs),
          context,
          agentId: args.agentId,
          userId: started.userId,
          channel: started.feedChannel,
          command: async (command) => {
            if (command === 'pause') await pauseTask('user');
            else if (command === 'resume') await resumeTask('plain');
            else {
              abort.abort();
              void agent?.stop();
            }
          },
        });
        await publisher.snapshot('Starting page');
      }

      if (args.onAskUser) {
        agent.onAskUser = async (q) => {
          await log('waiting', 'page_task');
          return Promise.race([
            args.onAskUser!(q),
            new Promise<string>((_, reject) =>
              abort.signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true })
            ),
          ]);
        };
      }

      agent.addEventListener('activity', (ev) => {
        const d = (ev as CustomEvent).detail;
        if (!d || completion) return;
        if (d.type === 'executing') args.onActivity?.({ type: 'executing', tool: d.tool, input: '' });
        if (d.type === 'executed') {
          const s = { tool: d.tool, input: '', output: '', ok: !toolFailed(d.output) };
          steps.push(s);
          args.onActivity?.({ type: 'executed', ...s });
          if (!s.ok) void log('failed', s.tool).catch(() => {});
        }
        if ((d.type === 'thinking' || d.type === 'retrying') && !controls.isPaused) args.onActivity?.({ type: d.type });
      });

      const r = await agent.execute(args.task);
      await queue;
      const status: TaskOutcomeStatus = abort.signal.aborted ? 'stopped' : completion?.status || 'failed';
      const success = status === 'completed';
      if (completion) steps.push({ tool: 'finish_task', ok: success });
      await log(success ? 'finished' : status === 'stopped' ? 'stopped' : 'errored', 'page_task');
      return {
        success,
        status,
        summary:
          status === 'stopped'
            ? 'Stopped by you.'
            : redact(completion?.summary || String(r.data || 'No result was returned.')).slice(0, 3000),
        steps,
        stopped: abort.signal.aborted,
      };
    } catch (e) {
      if (context) await log(abort.signal.aborted ? 'stopped' : 'errored', 'page_task').catch(() => {});
      const message = abort.signal.aborted
        ? 'Stopped by you.'
        : e instanceof Error
        ? e.message
        : 'Browser tool unavailable.';
      args.onActivity?.({ type: 'error', message });
      return {
        success: false,
        status: abort.signal.aborted
          ? 'stopped'
          : /requires the member|protected|permission|permitted/.test(message)
          ? 'blocked'
          : 'failed',
        summary: message,
        steps,
        stopped: abort.signal.aborted,
      };
    } finally {
      ended = true;
      window.removeEventListener(WEBSITE_CONFLICT_EVENT, onConflict);
      ready();
      spotlight?.dispose();
      errorBuffer.dispose();
      publisher?.dispose();
      observer?.disconnect();
      agent?.dispose();
      controller?.dispose();
      ignored.forEach((v, e) =>
        v === null ? e.removeAttribute('data-page-agent-ignore') : e.setAttribute('data-page-agent-ignore', v)
      );
      active = false;
    }
  })();

  return {
    done,
    stop: () => {
      abort.abort();
      void agent?.stop();
    },
    pause: (by) => {
      void pauseTask(by).catch(error => { if (!abort.signal.aborted) console.error('[agent/pause]', error); });
    },
    resume: (mode) => {
      void initialized.then(() => resumeTask(mode)).catch(error => { if (!abort.signal.aborted) console.error('[agent/resume]', error); });
    },
    redirect: async (value) => {
      const { interventionText } = await import('./intervention');
      const text = interventionText(value, context?.page);
      await pauseTask('user'); guard();
      if (!context || ended) throw new Error('The work session is no longer active.');
      const response = await fetch('/api/agent/execution', {
        method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, signal: abort.signal,
        body: JSON.stringify({ ...context, agentId: args.agentId, event: 'redirected', text }),
      });
      await readApiResponse(response); guard();
      if (!response.ok) throw new Error('Correction was not saved. The task remains paused.');
      correction += (correction ? '\n' : '') + text;
    },
  };
}
