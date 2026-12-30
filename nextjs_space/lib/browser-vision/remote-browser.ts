import { routineNavigation, routineTarget, type RoutineTarget } from './routine-browsing';
import type { FeedCursor } from './live-feed-types';
import type { ApprovalMode } from '@/lib/ai-team/execution-policy';
import type { Browser, BrowserContext, Page, CDPSession } from 'playwright-core';
import { publicEgress, publicUrl } from './remote-network';
import { allowedPage, SENSITIVE_SELECTOR, redact, hasSensitiveRequest } from './policy';
import { BrowserInputSchema, ScreenshotConflict, imageToViewport, type BrowserSnapshot, type BrowserInput } from './screenshot-contract';

type SnapshotStatus = { blocked: true; message: string };
type SnapshotSub = { send: (f: BrowserSnapshot | SnapshotStatus) => void; close: () => void };
const subscribers = new Map<string, Set<SnapshotSub>>();
const captureTimers = new Map<string, ReturnType<typeof setTimeout>>();
const inputSessions: Map<string, { page: Page; cdp: CDPSession }> = new Map();
const INTERACTIVE_STATES = ['running', 'paused', 'waiting_for_user', 'waiting_for_approval'];

const globals = globalThis as unknown as { npBrowser?: Promise<Browser>; npRemoteSessions?: Map<string, RemoteBrowser> };
const sessions = (globals.npRemoteSessions ||= new Map());
let opening = 0;
const MAX_SESSIONS = 5;

import { recordResearchSource, type ResearchEvidence } from './research-evidence';

export type RemoteAction = import('./computer-driver').ComputerAction;
export type PendingAction = {
  id: string;
  screenshotId?: string;
  sequence?: number;
  action: RemoteAction;
  label: string;
  url: string;
  identity?: string;
  expiresAt: number;
};

export type RemoteBrowser = {
  id: string;
  userId: string;
  agentId: string;
  context: BrowserContext;
  page: Page;
  egress: Awaited<ReturnType<typeof publicEgress>>;
  origins: Set<string>;
  edit: boolean;
  expiresAt: number;
  status: 'running' | 'paused' | 'waiting_for_approval' | 'waiting_for_user' | 'finished' | 'stopped' | 'failed';
  mode?: import('./computer-driver').ComputerMode;
  approvalMode?: ApprovalMode;
  manual?: boolean;
  goal: string;
  steps: number;
  failures: number;
  lastResult: string;
  pending?: PendingAction;
  busy: boolean;
  loop?: Promise<void>;
  actionApproved: boolean;
  screenshots: number;
  cursor?: FeedCursor;
  needsVerification: boolean;
  pageLock: Promise<void>;
  pageVersion: number;
  timer: ReturnType<typeof setTimeout>;
  autoRunRoutine?: boolean;
  humanControl?: boolean;
  controlVersion?: number;
  heldInputs?: Set<string>;
  snapshot?: BrowserSnapshot;
  snapshotSequence?: number;
  lastActionId?: string;
  visibleAction?: import('./live-feed-types').FeedAction;
  visibleActionSequence?: number;
  eventSequence?: number;
  toolHistory?: any[];
  pendingTool?: import('./computer-use-engine').ToolCall;
  modelUsage?: { input: number; output: number; calls: number };
  zoomImage?: { image: string; region: string };
  inputReceipts?: Map<string, { state: 'started' | 'completed' | 'failed'; screenshotId?: string }>;
  tabs?: WeakMap<Page, string>;
  userChanges?: string[];
  research?: ResearchEvidence;
  researchMessageId?: string;
};

const AX_INTERACTIVE_ROLES = new Set([
  'button', 'link', 'textbox', 'searchbox', 'combobox', 'listbox', 'option',
  'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'spinbutton', 'slider',
]);

async function browser() {
  if (!globals.npBrowser) {
    globals.npBrowser = (async () => {
      const { chromium: playwright } = await import('playwright-core');
      const externalWs = process.env.BROWSER_CDP_WS_URL?.trim();
      const baseFlags = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-quic',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        '--proxy-bypass-list=<-loopback>',
      ];

      let instance: Browser | undefined;
      if (externalWs) {
        instance = await playwright.connectOverCDP(externalWs);
      } else {
        let lastErr: unknown;
        // 1) Try Playwright's default Chromium or system Chromium/Chrome first on standard Linux containers.
        const systemCandidates = [
          undefined, // playwright default managed executable
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/google-chrome',
        ];
        try {
          const { default: sparticuz } = await import('@sparticuz/chromium');
          const spPath = await sparticuz.executablePath().catch(() => '');
          if (spPath) {
            try {
              instance = await playwright.launch({
                executablePath: spPath,
                args: [...new Set([...sparticuz.args.filter((a) => !a.includes('single-process')), ...baseFlags])],
                headless: true,
              });
            } catch (e) {
              lastErr = e;
            }
          }
        } catch (e) {
          lastErr = e;
        }
        if (!instance) {
          for (const exe of systemCandidates) {
            try {
              instance = await playwright.launch({
                ...(exe ? { executablePath: exe } : {}),
                args: baseFlags,
                headless: true,
              });
              break;
            } catch (e) {
              lastErr = e;
            }
          }
        }
        if (!instance) throw lastErr || new Error('No Chromium executable could be launched on this server.');
      }

      instance.on('disconnected', () => {
        globals.npBrowser = undefined;
        for (const s of sessions.values()) {
          s.status = 'failed';
          s.egress.close();
          clearTimeout(s.timer);
        }
        sessions.clear();
      });
      return instance;
    })().catch((e) => {
      globals.npBrowser = undefined;
      throw e;
    });
  }
  return globals.npBrowser;
}

export function getRemote(id: string, userId: string) {
  const s = sessions.get(id);
  if (!s || s.userId !== userId || s.expiresAt <= Date.now()) {
    throw new Error('Browser session ended or is on another app instance. Open a new browser; completed actions will not be retried.');
  }
  return s;
}

export function remoteList(userId: string) {
  return Array.from(sessions.values()).filter((s) => s.userId === userId && s.expiresAt > Date.now());
}

function destination(s: RemoteBrowser, raw: string) {
  const u = publicUrl(raw);
  if (!s.origins.has(u.origin)) {
    if (s.autoRunRoutine && routineNavigation(u.href)) s.origins.add(u.origin);
    else if (s.approvalMode === 'SKIP') s.origins.add(u.origin);
    else throw new Error('Destination requires your approval: ' + u.origin);
  }
  if (
    (u.hostname === 'npsprout.com' || u.hostname.endsWith('.npsprout.com') || u.hostname.endsWith('.abacusai.app')) &&
    (!allowedPage(u.pathname) ||
      ['/website', '/website-builder', '/my-website', '/inbox', '/referrals', '/reviews', '/practice-info', '/settings', '/onboarding', '/listings/handover'].some(
        (root) => u.pathname === root || u.pathname.startsWith(root + '/')
      ))
  ) {
    throw new Error('This internal route is protected.');
  }
  return u.href;
}

export async function openRemote(args: {
  id: string;
  userId: string;
  agentId: string;
  url: string;
  origins: string[];
  edit: boolean;
  goal: string;
  autoRunRoutine?: boolean;
  manual?: boolean;
}) {
  // Evict expired sessions before checking concurrent slot count.
  const now = Date.now();
  for (const [sid, existing] of sessions.entries()) {
    if (existing.expiresAt <= now) await closeRemote(sid, existing.userId).catch(() => sessions.delete(sid));
  }
  if (sessions.size + opening >= MAX_SESSIONS) {
    throw new Error('Five browser sessions are already open. Close a session before opening another.');
  }
  opening++;
  let egress: Awaited<ReturnType<typeof publicEgress>> | undefined;
  let context: BrowserContext | undefined;
  try {
    const u = publicUrl(args.url);
    const origins = new Set([u.origin, ...args.origins.map((x) => publicUrl(x).origin)]);
    egress = await publicEgress();
    context = await (await browser()).newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
      acceptDownloads: false,
      proxy: { server: egress.server, bypass: '<-loopback>' },
      permissions: [],
      ignoreHTTPSErrors: false,
    });
    const page = await context.newPage();
    const s: RemoteBrowser = {
      ...args,
      origins,
      context,
      page,
      egress,
      expiresAt: Date.now() + 15 * 60000,
      status: 'running',
      steps: 0,
      failures: 0,
      lastResult: '',
      busy: false,
      actionApproved: false,
      screenshots: 0,
      needsVerification: false,
      pageLock: Promise.resolve(),
      pageVersion: 0,
      timer: setTimeout(() => {
        void closeRemote(args.id, args.userId);
      }, 15 * 60000),
    };
    s.timer.unref?.();
    context.setDefaultTimeout(8000);
    context.setDefaultNavigationTimeout(20000);
    await context.routeWebSocket('**/*', (ws) => ws.close());
    await context.route('**/*', async (route) => {
      try {
        const request = route.request();
        const ru = publicUrl(request.url());
        if (request.isNavigationRequest()) {
          // Allow top-level HTTP redirects when the user manually opened/navigated in the URL bar,
          // while still blocking private/internal routes in destination().
          if (args.manual && request.frame() === s.page.mainFrame()) s.origins.add(ru.origin);
          destination(s, request.url());
        }
        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && !s.actionApproved) {
          // Allow harmless GraphQL/query read POSTs only when body contains no mutations.
          const isReadOnlyPost =
            request.method() === 'POST' &&
            /\/graphql|\/search|\/query/i.test(request.url()) &&
            !/\bmutation\b/i.test(request.postData() || '');
          if (!isReadOnlyPost) throw new Error('Submission requires approval');
        }
        await route.continue();
      } catch {
        await route.abort('blockedbyclient');
      }
    });
    context.on('page', (p) => {
      p.on('dialog', (d) => void d.dismiss());
      p.on('download', (d) => void d.cancel());
      if (context!.pages().length > 5) void p.close();
    });
    page.on('dialog', (d) => void d.dismiss());
    page.on('download', (d) => void d.cancel());
    await context.exposeBinding('__npBrowserChanged', ({ page: changedPage }) => {
      if (changedPage === s.page) invalidateSnapshot(s);
    });
    await context.addInitScript(() => {
      let queued = false;
      const changed = () => {
        if (queued) return;
        queued = true;
        setTimeout(() => {
          queued = false;
          void (window as any).__npBrowserChanged().catch(() => {});
        }, 80);
      };
      const observe = () => {
        new MutationObserver((records) => {
          if (records.some((r) => r.type !== 'attributes' || !r.attributeName?.startsWith('data-np-'))) changed();
        }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
        addEventListener('scroll', changed, true);
        addEventListener('input', changed, true);
      };
      if (document.documentElement) observe();
      else addEventListener('DOMContentLoaded', observe, { once: true });
    });
    const watchPage = (p: Page) => {
      p.on('framenavigated', (f) => {
        if (p === s.page && f === p.mainFrame()) invalidateSnapshot(s);
      });
      p.on('crash', () => {
        s.status = 'failed';
        s.snapshot = undefined;
      });
    };
    watchPage(page);
    context.on('page', watchPage);
    sessions.set(s.id, s);
    await page.goto(destination(s, args.url), { waitUntil: 'domcontentloaded' });
    // Re-register final redirected public origin when opened manually so screenshots don't crash on geo-redirects (e.g. google.com -> google.com.ph).
    try {
      const landed = publicUrl(page.url());
      if (args.manual) s.origins.add(landed.origin);
    } catch {
      /* ignore */
    }
    try {
      await remoteFrame(s);
    } catch (frameErr) {
      // Do not tear down a healthy browser session if a first-load page has a consent/CAPTCHA gate;
      // leave the session paused for the member to view/Take Over.
      if (s.status !== 'waiting_for_user') {
        console.warn('[browser/openRemote] initial frame capture skipped:', frameErr instanceof Error ? frameErr.message : frameErr);
      }
    }
    return s;
  } catch (e) {
    sessions.delete(args.id);
    await context?.close().catch(() => {});
    egress?.close();
    throw e;
  } finally {
    opening--;
  }
}

/** Manual URL-bar navigation triggered by the member inside the chat widget. */
export async function navigateRemote(s: RemoteBrowser, rawUrl: string): Promise<BrowserSnapshot> {
  const u = publicUrl(rawUrl);
  s.origins.add(u.origin);
  await s.page.goto(destination(s, u.href), { waitUntil: 'domcontentloaded' });
  invalidateSnapshot(s);
  return remoteFrame(s, true);
}

export async function closeRemote(id: string, userId: string) {
  const s = sessions.get(id);
  if (!s || s.userId !== userId) return;
  s.status = 'stopped';
  sessions.delete(id);
  clearTimeout(s.timer);
  clearTimeout(captureTimers.get(id));
  captureTimers.delete(id);
  for (const sub of subscribers.get(id) || []) sub.close();
  subscribers.delete(id);
  s.snapshot = undefined;
  inputSessions.delete(id);
  await s.context.close().catch(() => {});
  s.egress.close();
}

export async function withRemotePage<T>(s: RemoteBrowser, work: () => Promise<T>): Promise<T> {
  const previous = s.pageLock;
  let release!: () => void;
  s.pageLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  s.busy = true;
  try {
    return await work();
  } finally {
    s.busy = false;
    release();
  }
}

export async function targetIdentity(s: RemoteBrowser, target?: string) {
  if (!target || !/^\[data-np-browser-id="\d+"\]$/.test(target)) return '';
  const el = s.page.locator(target);
  if ((await el.count()) !== 1) throw new Error('Target changed');
  return el.evaluate((e) =>
    JSON.stringify([
      e.tagName,
      e.getAttribute('id'),
      e.getAttribute('name'),
      e.getAttribute('type'),
      e.getAttribute('href'),
      e.getAttribute('formaction'),
      e.getAttribute('aria-label'),
      e.textContent?.slice(0, 300),
    ])
  );
}

const excluded = SENSITIVE_SELECTOR + ', textarea, select, input, [contenteditable], canvas, video, iframe';

async function safePage(s: RemoteBrowser) {
  destination(s, s.page.url());
  const challenge = await s.page
    .locator('input[type=password]:visible, [name*=captcha i]:visible, [autocomplete=one-time-code]:visible, [data-sensitive-page]')
    .count();
  const sensitive = await s.page
    .locator('body')
    .evaluate((e) => /\b(patient records?|medical records?|diagnosis|social security|private key|access token)\b/i.test(e.textContent || ''));
  if (challenge || sensitive) {
    recordResearchSource(s, s.page.url(), { reason: 'Sign-in, a challenge, or protected content prevented inspection. This source is incomplete.' });
    s.status = 'waiting_for_user';
    throw new Error('Authentication or protected content requires the user. No credential or challenge data was read.');
  }
}

/** Real CDP Accessibility Tree snapshot (compact semantic outline for Claude-style grounding). */
async function readCompactAXTree(s: RemoteBrowser): Promise<string[]> {
  try {
    const cdp = await inputCdp(s);
    const res = (await cdp.send('Accessibility.getFullAXTree')) as {
      nodes?: Array<{ ignored?: boolean; role?: { value?: string }; name?: { value?: string }; value?: { value?: string } }>;
    };
    const nodes = Array.isArray(res?.nodes) ? res.nodes : [];
    const lines: string[] = [];
    for (const node of nodes) {
      if (lines.length >= 120) break;
      if (!node || node.ignored) continue;
      const role = String(node.role?.value || '').toLowerCase();
      if (!AX_INTERACTIVE_ROLES.has(role) && role !== 'heading') continue;
      const name = redact(String(node.name?.value || '').replace(/\s+/g, ' ').trim()).slice(0, 100);
      if (!name) continue;
      const val = node.value?.value ? ` val="${redact(String(node.value.value)).slice(0, 40)}"` : '';
      lines.push(`${role} "${name}"${val}`);
    }
    return lines;
  } catch {
    return [];
  }
}

export async function inspectRemote(s: RemoteBrowser) {
  await safePage(s);
  const [domObs, axTree] = await Promise.all([
    s.page.evaluate(({ excluded }) => {
      const targets = Array.from(
        document.querySelectorAll('a,button,input:not([type=hidden]),textarea,select,[role=button],[contenteditable=true]')
      )
        .filter(
          (el) =>
            el.getClientRects().length &&
            !el.closest('[data-sensitive], [data-private], iframe') &&
            !el.matches('[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]')
        )
        .slice(0, 150);
      document.querySelectorAll('[data-np-browser-id]').forEach((el) => el.removeAttribute('data-np-browser-id'));
      const elements = targets.map((el, i) => {
        el.setAttribute('data-np-browser-id', String(i));
        return {
          target: `[data-np-browser-id="${i}"]`,
          role: el.tagName.toLowerCase(),
          name: (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.textContent || '')
            .slice(0, 150)
            .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
            .replace(/\b(?:\d[ -]?){9,19}\b/g, '[private]'),
          type: el.getAttribute('type'),
          focused: el === document.activeElement,
          bounds: (() => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          })(),
        };
      });
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll(excluded + ', script, style, noscript').forEach((el) => el.remove());
      const images = Array.from(document.querySelectorAll('img'))
        .filter((img) => {
          if (img.closest('[data-sensitive], [data-private], iframe')) return false;
          const src = img.currentSrc || img.src || '';
          return src.startsWith('https://') && img.naturalWidth >= 160 && img.naturalHeight >= 100;
        })
        .slice(0, 12)
        .map((img) => ({
          src: (img.currentSrc || img.src || '').slice(0, 500),
          alt: (img.getAttribute('alt') || '').slice(0, 120),
          width: img.naturalWidth,
          height: img.naturalHeight,
        }));
      return {
        title: document.title,
        text: (clone.textContent || '')
          .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
          .replace(/\b(?:\d[ -]?){9,19}\b/g, '[private]')
          .replace(/\s+/g, ' ')
          .slice(0, 5000),
        elements,
        images,
      };
    }, { excluded }),
    readCompactAXTree(s),
  ]);

  const blocked = /^(?:access denied|forbidden|just a moment|sign in to continue|log in to continue|verify (?:you are|that you are) human)/i.test(domObs.text.trim()) || /^(?:access denied|forbidden|just a moment|sign in|log in)(?:\s|$)/i.test(domObs.title.trim());
  recordResearchSource(s, s.page.url(), blocked ? { reason: 'The page shows an access or sign-in barrier; its content has not been inspected.' } : domObs);
  return {
    ...domObs,
    axTree, // Real CDP Accessibility.getFullAXTree summary alongside DOM element targets!
  };
}

function remoteTabs(s: RemoteBrowser): NonNullable<BrowserSnapshot['tabs']> {
  s.tabs ||= new WeakMap();
  return s.context.pages().filter(p => !p.isClosed()).map((page, i) => {
    if (!s.tabs!.has(page)) s.tabs!.set(page, crypto.randomUUID());
    let url = ''; let title = `Tab ${i + 1}`;
    try { const u = publicUrl(page.url()); url = redact(u.origin + u.pathname); title = u.hostname; } catch { /* protected or opening tab: no content disclosed */ }
    return { id: s.tabs!.get(page)!, title, url, active: page === s.page };
  });
}

export async function remoteFrame(s: RemoteBrowser, force = false): Promise<BrowserSnapshot> {
  await safePage(s);
  if (!force && s.snapshot && s.snapshot.page_version === s.pageVersion) return s.snapshot;
  const version = s.pageVersion;
  const page = s.page;
  const viewport = page.viewportSize() || { width: 1280, height: 800 };

  // Fast bounded TreeWalker mask instead of expensive `body *` evaluateAll scan.
  const identifiers = await s.page.evaluate(() => {
    const RE = /@|\b\d{3}[- .]?\d{2,3}[- .]?\d{4}\b|token|api.?key|private.?key/i;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let count = 0;
    let node: Node | null;
    let scanned = 0;
    while ((node = walker.nextNode()) && scanned < 2000) {
      scanned++;
      const txt = node.nodeValue || '';
      if (txt.length > 3 && RE.test(txt) && node.parentElement) {
        node.parentElement.setAttribute('data-np-mask', 'true');
        count++;
      }
    }
    return count;
  });

  try {
    const image = await s.page.screenshot({
      type: 'jpeg',
      quality: 60,
      fullPage: false,
      scale: 'css',
      animations: 'disabled',
      mask: [s.page.locator(excluded), s.page.locator('[data-np-mask]')],
      maskColor: '#dce5dc',
      timeout: 8000,
    });
    await safePage(s);
    if (page !== s.page || version !== s.pageVersion) {
      throw new ScreenshotConflict('Page changed during capture; request a new screenshot');
    }
    s.tabs ||= new WeakMap();
    if (!s.tabs.has(page)) s.tabs.set(page, crypto.randomUUID());
    const at = Date.now();
    const url = new URL(page.url());
    const frame: BrowserSnapshot = {
      image: 'data:image/jpeg;base64,' + image.toString('base64'),
      at,
      width: viewport.width,
      height: viewport.height,
      cursor: s.cursor,
      screenshot_id: crypto.randomUUID(),
      browser_session_id: s.id,
      task_id: s.id,
      tab_id: s.tabs.get(page)!,
      tabs: remoteTabs(s),
      captured_at: new Date(at).toISOString(),
      viewport_width: viewport.width,
      viewport_height: viewport.height,
      device_scale_factor: 1,
      image_width: viewport.width,
      image_height: viewport.height,
      url: url.origin + url.pathname,
      page_title: redact(await page.title()).slice(0, 200),
      agent_id: s.agentId,
      action: s.visibleAction?.id === s.lastActionId ? s.visibleAction : undefined,
      action_id: s.lastActionId,
      sequence_number: (s.snapshotSequence = (s.snapshotSequence || 0) + 1),
      page_version: version,
    };
    s.snapshot = frame;
    for (const sub of subscribers.get(s.id) || []) {
      try {
        sub.send(frame);
      } catch {
        sub.close();
      }
    }
    return frame;
  } finally {
    if (identifiers) {
      await s.page.locator('[data-np-mask]').evaluateAll((els) => els.forEach((el) => el.removeAttribute('data-np-mask'))).catch(() => {});
    }
  }
}

export function needsApproval(s: RemoteBrowser, a: RemoteAction) {
  if (a.tool === 'navigate_browser' || a.tool === 'open_tab') {
    const u = publicUrl(a.url || '');
    if (s.approvalMode === 'MANUAL') return true;
    if (s.approvalMode === 'SKIP') return false;
    return s.autoRunRoutine ? !routineNavigation(u.href) : !s.origins.has(u.origin);
  }
  const mutating = ['click_element', 'type_text', 'select_option', 'close_tab', 'click', 'double_click', 'right_click', 'middle_click', 'drag', 'press_key'].includes(a.tool);
  if (!mutating) return false;
  if (s.approvalMode === 'MANUAL') return true;
  if (s.approvalMode === 'SKIP') return false;
  return true;
}

export async function isRoutineBrowserAction(s: RemoteBrowser, a: RemoteAction) {
  if (s.approvalMode === 'MANUAL') return false;
  if (!s.autoRunRoutine || !s.edit) return false;
  if (!['click', 'click_element', 'middle_click', 'type_text', 'press_key'].includes(a.tool)) return false;
  if (a.target && !/^\[data-np-browser-id="\d+"\]$/.test(a.target)) return false;
  const target = (await s.page.evaluate(
    ({ selector, x, y, focused }) => {
      const raw = selector
        ? document.querySelector(selector)
        : focused
        ? document.activeElement
        : typeof x === 'number' && typeof y === 'number'
        ? document.elementFromPoint(x, y)
        : null;
      if (!raw) return null;
      const e = raw.closest('a,button,input,textarea,[role=button]') || raw;
      const form = e.closest('form');
      const label = [
        e.getAttribute('aria-label'),
        e.getAttribute('name'),
        e.getAttribute('placeholder'),
        e.getAttribute('id'),
        e.tagName === 'A' || e.tagName === 'BUTTON' ? e.textContent : '',
      ]
        .filter(Boolean)
        .join(' ')
        .slice(0, 250);
      return {
        tag: e.tagName,
        type: e.getAttribute('type') || '',
        label,
        href: e.tagName === 'A' ? (e as HTMLAnchorElement).href : '',
        search:
          e.getAttribute('type') === 'search' ||
          e.getAttribute('role') === 'searchbox' ||
          !!e.closest('[role=search]') ||
          /search|query/i.test(label),
        method: (form?.getAttribute('method') || 'get').toLowerCase(),
        blocked:
          !!e.closest('[data-sensitive],[data-private],iframe') ||
          e.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]'),
      };
    },
    { selector: a.target, x: a.x, y: a.y, focused: a.tool === 'type_text' || a.tool === 'press_key' }
  )) as RoutineTarget | null;
  return routineTarget(a, target);
}

export async function actRemote(s: RemoteBrowser, a: RemoteAction) {
  const tool = a.tool;
  const kind: import('./live-feed-types').FeedActionKind = /click/.test(tool) ? 'click' : /type/.test(tool) ? 'type' : /scroll/.test(tool) ? 'scroll' : /navigate|tab|back|forward|reload/.test(tool) ? 'navigate' : /key/.test(tool) ? 'key' : /select/.test(tool) ? 'select' : /verify/.test(tool) ? 'verify' : /move|drag/.test(tool) ? 'move' : tool === 'wait' ? 'wait' : 'look';
  const id = s.lastActionId && s.lastActionId !== s.visibleAction?.id ? s.lastActionId : crypto.randomUUID(); s.lastActionId = id;
  const viewport = s.page.viewportSize() || {width:1280,height:800};
  const u = new URL(s.page.url());
  const action: import('./live-feed-types').FeedAction = {id,executionId:s.id,agentId:s.agentId,page:u.origin+u.pathname,kind,label:tool.replace(/_/g,' '),at:Date.now(),sequence:s.visibleActionSequence=(s.visibleActionSequence||0)+1,status:'started',x:typeof a.x==='number'?a.x/viewport.width:undefined,y:typeof a.y==='number'?a.y/viewport.height:undefined};
  s.visibleAction=action;
  try { const result=await performRemoteAction(s,a); s.visibleAction={...action,at:Date.now(),status:'completed'}; return result; }
  catch(error) { s.visibleAction={...action,at:Date.now(),status:'failed'}; invalidateSnapshot(s); throw error; }
}

async function performRemoteAction(s: RemoteBrowser, a: RemoteAction) {
  await safePage(s);
  if (a.screenshotId) assertSnapshot(s, a.screenshotId, a.sequence!);
  if (a.tool === 'zoom') {
    const f = s.snapshot!;
    const x = a.x || 0;
    const y = a.y || 0;
    const width = a.width || 0;
    const height = a.height || 0;
    if (!width || !height || x + width > f.width || y + height > f.height) throw new Error('Invalid zoom region');
    const { default: sharp } = await import('sharp');
    const image = await sharp(Buffer.from(f.image.split(',')[1], 'base64'))
      .extract({ left: Math.floor(x), top: Math.floor(y), width, height })
      .resize({ width: Math.min(width * 2, 1280) })
      .jpeg()
      .toBuffer();
    s.zoomImage = {
      image: 'data:image/jpeg;base64,' + image.toString('base64'),
      region: JSON.stringify({ x, y, width, height, screenshotId: f.screenshot_id, coordinates: 'Use original full-viewport coordinates' }),
    };
    return 'Zoomed the masked screenshot region';
  }
  if (a.tool === 'get_page_state') {
    return JSON.stringify({
      url: s.snapshot?.url,
      title: s.snapshot?.page_title,
      tab: s.snapshot?.tab_id,
      viewport: { width: s.snapshot?.viewport_width, height: s.snapshot?.viewport_height, deviceScaleFactor: s.snapshot?.device_scale_factor },
      screenshot: { id: s.snapshot?.screenshot_id, sequence: s.snapshot?.sequence_number, width: s.snapshot?.image_width, height: s.snapshot?.image_height },
    });
  }
  if (a.tool === 'wait') {
    await s.page.waitForTimeout(a.duration ?? 300);
    return 'Bounded wait completed';
  }
  if (
    ['click', 'double_click', 'right_click', 'middle_click', 'move_mouse', 'drag', 'press_key', 'scroll', 'back', 'forward'].includes(a.tool) ||
    (a.tool === 'type_text' && !a.target)
  ) {
    const kind = ['double_click', 'right_click', 'middle_click'].includes(a.tool) ? 'click' : a.tool;
    const event = BrowserInputSchema.parse({
      kind,
      x: a.x,
      y: a.y,
      endX: a.endX,
      endY: a.endY,
      deltaX: a.deltaX || 0,
      deltaY: a.deltaY || 0,
      key: a.value,
      text: a.value,
      button: a.tool === 'right_click' ? 'right' : a.tool === 'middle_click' ? 'middle' : 'left',
      clickCount: a.tool === 'double_click' ? 2 : 1,
    });
    const feedback = await executeHumanAction(s, event, 'agent');
    return JSON.stringify({ dispatch: 'completed', ...feedback, verification: 'Inspect updated screenshot and verify result' });
  }
  if (a.tool === 'navigate_browser' || a.tool === 'open_tab') {
    const url = destination(s, a.url || '');
    if (a.tool === 'open_tab') {
      if (s.context.pages().length >= 5) throw new Error('Tab limit reached');
      s.page = await s.context.newPage();
    }
    await s.page.goto(url, { waitUntil: 'domcontentloaded' });
    return 'Navigation verified: ' + new URL(s.page.url()).origin + new URL(s.page.url()).pathname;
  }
  if (a.tool === 'switch_tab') {
    const p = s.context.pages().find(page => s.tabs?.get(page) === a.value);
    if (!p) throw new Error('Tab is not available');
    s.page = p;
    invalidateSnapshot(s);
    await inspectRemote(s);
    return 'Switched to tab ' + a.value;
  }
  if (a.tool === 'close_tab') {
    if (s.context.pages().length < 2) throw new Error('Keep one tab open, or stop the session');
    await s.page.close();
    s.page = s.context.pages()[0];
    invalidateSnapshot(s);
    return 'Closed the selected tab';
  }
  if (a.tool === 'scroll_page') {
    await s.page.mouse.wheel(0, a.value === 'up' ? -500 : 500);
    return 'Scrolled the selected viewport';
  }
  if (a.tool === 'inspect_page') return JSON.stringify(await inspectRemote(s));
  if (a.tool === 'verify_action') {
    const observation = await inspectRemote(s);
    const text = redact(observation.text);
    if (!a.value || !text.includes(a.value)) throw new Error('Expected result is not visible');
    return 'Verified the expected visible result';
  }
  if (!s.edit) throw new Error('Editing was not authorized for this session');
  if (!a.target || !/^\[data-np-browser-id="\d+"\]$/.test(a.target)) throw new Error('Invalid observed target');
  const el = s.page.locator(a.target);
  if ((await el.count()) !== 1 || !(await el.isVisible())) throw new Error('Target changed; inspect again');
  const meta = await el.evaluate((e) => ({
    blocked: !!e.closest('[data-sensitive],[data-private],iframe') || e.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]'),
    label: [e.getAttribute('name'), e.getAttribute('id'), e.getAttribute('autocomplete'), e.getAttribute('type'), e.textContent].join(' '),
  }));
  if (meta.blocked || /password|patient|diagnos|credit.card|ssn|token|secret|captcha|one.time/i.test(meta.label)) {
    throw new Error('This field or action is protected');
  }
  await s.page.bringToFront();
  await el.hover();
  const box = await el.boundingBox();
  if (box) s.cursor = { x: (box.x + box.width / 2) / 1280, y: (box.y + box.height / 2) / 800, kind: a.tool === 'click_element' ? 'click' : 'hover', at: Date.now() };
  if (a.tool === 'hover_element') return 'Hovered over the observed element';
  if (a.tool === 'type_text') {
    if (!a.value || a.value.length > 3000 || hasSensitiveRequest(a.value)) throw new Error('Sensitive or invalid input is not allowed');
    await el.fill(a.value);
    if ((await el.inputValue()) !== a.value) throw new Error('Input verification failed');
    return 'Entered text and verified the field value';
  }
  if (a.tool === 'select_option') {
    await el.selectOption({ label: a.value || '' });
    if ((await el.locator('option:checked').textContent()) !== a.value) throw new Error('Selection did not verify');
    return 'Selected and verified the requested option';
  }
  if (a.tool === 'click_element') {
    await el.click();
    return 'Click executed; verify the resulting page before claiming completion';
  }
  throw new Error('Unsupported browser action');
}

export function invalidateSnapshot(s: RemoteBrowser) {
  s.pageVersion++;
  if (!subscribers.get(s.id)?.size || captureTimers.has(s.id) || !INTERACTIVE_STATES.includes(s.status)) return;
  const timer = setTimeout(() => {
    captureTimers.delete(s.id);
    void withRemotePage(s, () => remoteFrame(s)).catch(() => {
      s.snapshot = undefined;
      for (const sub of subscribers.get(s.id) || []) {
        sub.send({ blocked: true, message: 'Screenshot unavailable or protected. Request a fresh screenshot when ready.' });
      }
    });
  }, 600);
  timer.unref?.();
  captureTimers.set(s.id, timer);
}

export function assertSnapshot(s: RemoteBrowser, id: string, sequence: number) {
  const f = s.snapshot;
  if (!f || f.screenshot_id !== id || f.sequence_number !== sequence || f.page_version !== s.pageVersion || f.tab_id !== s.tabs?.get(s.page)) {
    throw new ScreenshotConflict('The page changed. Refresh the screenshot before acting.');
  }
  return f;
}

export async function subscribeSnapshots(s: RemoteBrowser, sub: SnapshotSub) {
  let group = subscribers.get(s.id);
  if (!group) subscribers.set(s.id, (group = new Set()));
  group.add(sub);
  try {
    const frame = await withRemotePage(s, () => remoteFrame(s));
    sub.send(frame);
  } catch {
    sub.send({ blocked: true, message: 'Screenshot unavailable or protected.' });
  }
  return () => {
    group!.delete(sub);
    if (!group!.size) {
      subscribers.delete(s.id);
      clearTimeout(captureTimers.get(s.id));
      captureTimers.delete(s.id);
    }
  };
}

export async function executeHumanAction(s: RemoteBrowser, event: BrowserInput, actor: 'user' | 'agent' = 'user') {
  if ((actor === 'user' ? !s.humanControl || s.status !== 'paused' : s.humanControl || !['running', 'waiting_for_approval'].includes(s.status)) || s.expiresAt <= Date.now()) {
    throw new ScreenshotConflict('Take control before sending input');
  }
  if (event.kind === 'release') {
    await releaseRemoteInput(s);
    return;
  }
  await safePage(s);
  const f = s.snapshot!;
  let hit: { role: string; label: string; interactive: boolean } | undefined;
  const point = (x: number, y: number) =>
    imageToViewport(x, y, { width: f.image_width, height: f.image_height }, { width: f.viewport_width, height: f.viewport_height });
  if (!s.edit && ['click', 'drag', 'type_text', 'press_key'].includes(event.kind)) {
    throw new Error('Editing was not authorized for this session');
  }
  if ('x' in event) {
    const p = point(event.x, event.y);
    const blocked = await s.page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return !el || !!el.closest('[data-sensitive],[data-private],iframe') || el.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]');
    }, p);
    if (blocked) throw new Error('Protected target');
    hit = await s.page.evaluate(({ x, y }) => {
      const raw = document.elementFromPoint(x, y)!;
      const e = raw.closest('a,button,input,textarea,select,[role=button],[contenteditable]') || raw;
      return {
        role: e.tagName.toLowerCase(),
        label: (e.getAttribute('aria-label') || e.getAttribute('placeholder') || (['A', 'BUTTON'].includes(e.tagName) ? e.textContent : '') || '').slice(0, 120),
        interactive: e.matches('a,button,input,textarea,select,[role=button],[contenteditable]'),
      };
    }, p);
    hit.label = redact(hit.label);
    await s.page.mouse.move(p.x, p.y);
    if (event.kind === 'click') await s.page.mouse.click(p.x, p.y, { button: event.button, clickCount: event.clickCount });
    if (event.kind === 'drag') {
      const end = point(event.endX, event.endY);
      await s.page.mouse.down();
      try {
        await s.page.mouse.move(end.x, end.y, { steps: 8 });
      } finally {
        await s.page.mouse.up();
      }
    }
    if (event.kind === 'scroll') await s.page.mouse.wheel(event.deltaX, event.deltaY);
    s.cursor = { x: p.x / f.viewport_width, y: p.y / f.viewport_height, kind: event.kind === 'click' ? 'click' : 'hover', at: Date.now(), actor };
  }
  if (event.kind === 'type_text' || event.kind === 'press_key') {
    const protectedField = await s.page.evaluate(() => {
      const e = document.activeElement;
      return !!e && (e.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]') || !!e.closest('[data-sensitive],[data-private],iframe'));
    });
    if (protectedField || (event.kind === 'type_text' && hasSensitiveRequest(event.text))) throw new Error('Sensitive input is not allowed');
    if (event.kind === 'type_text') await s.page.keyboard.insertText(event.text);
    else await s.page.keyboard.press(event.key);
  }
  if (event.kind === 'open_tab') {
    const u = publicUrl(event.url);
    if (s.context.pages().length >= 5) throw new Error('Tab limit reached');
    s.origins.add(u.origin);
    const url = destination(s, event.url);
    s.page = await s.context.newPage();
    await s.page.goto(url, { waitUntil: 'domcontentloaded' });
  }
  if (event.kind === 'switch_tab') {
    const page = s.context.pages().find(p => s.tabs?.get(p) === event.tabId);
    if (!page) throw new ScreenshotConflict('Tab is no longer available');
    s.page = page;
  }
  if (event.kind === 'close_tab') {
    if (s.context.pages().length < 2) throw new Error('Keep one tab open, or stop the session');
    await s.page.close();
    s.page = s.context.pages()[0];
  }
  if (event.kind === 'navigate') {
    const u = publicUrl(event.url);
    s.origins.add(u.origin);
    await s.page.goto(destination(s, event.url), { waitUntil: 'domcontentloaded' });
  }
  if (event.kind === 'back') await s.page.goBack({ waitUntil: 'domcontentloaded' });
  if (event.kind === 'forward') await s.page.goForward({ waitUntil: 'domcontentloaded' });
  if (event.kind === 'reload') await s.page.reload({ waitUntil: 'domcontentloaded' });
  await s.page
    .evaluate(() => new Promise<void>((resolve) => {
      let done = false;
      const end = () => { if (!done) { done = true; resolve(); } };
      requestAnimationFrame(() => requestAnimationFrame(end));
      setTimeout(end, 200);
    }))
    .catch(() => {});
  invalidateSnapshot(s);
  if (actor === 'user') s.userChanges = [...(s.userChanges || []), event.kind].slice(-20);
  const focus = await s.page
    .evaluate(() => {
      const e = document.activeElement;
      return e ? { role: e.tagName.toLowerCase(), label: (e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').slice(0, 80) } : null;
    })
    .catch(() => null);
  if (focus) focus.label = redact(focus.label);
  return { hit, focus };
}

export async function releaseRemoteInput(s: RemoteBrowser) {
  if (!s.heldInputs?.size) return;
  const cdp = await inputCdp(s);
  for (const key of s.heldInputs) {
    if (key.startsWith('mouse:')) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: (s.cursor?.x || 0) * 1280,
        y: (s.cursor?.y || 0) * 800,
        button: key.slice(6) as 'left' | 'right' | 'middle',
        clickCount: 1,
      });
    } else {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: key.slice(4) });
    }
  }
  s.heldInputs.clear();
}

export type RemoteInputEvent =
  | { kind: 'release' }
  | { kind: 'mousemove'; x: number; y: number }
  | { kind: 'mousedown'; x: number; y: number; button: 'left' | 'right' | 'middle' }
  | { kind: 'mouseup'; x: number; y: number; button: 'left' | 'right' | 'middle' }
  | { kind: 'wheel'; x: number; y: number; deltaX: number; deltaY: number }
  | { kind: 'keydown'; key: string; code: string; text?: string; modifiers?: number }
  | { kind: 'keyup'; key: string; code: string; modifiers?: number };

async function inputCdp(s: RemoteBrowser) {
  const cached = inputSessions.get(s.id);
  if (cached && cached.page === s.page) return cached.cdp;
  if (cached) void cached.cdp.detach().catch(() => {});
  const cdp = await s.context.newCDPSession(s.page);
  inputSessions.set(s.id, { page: s.page, cdp });
  return cdp;
}

const finite = (n: unknown, lo: number, hi: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0;

export async function dispatchRemoteInput(s: RemoteBrowser, event: RemoteInputEvent): Promise<void> {
  if (!s.humanControl || s.status !== 'paused' || s.expiresAt <= Date.now()) {
    throw new Error('Take over this session before sending input');
  }
  if (event.kind === 'release') {
    await releaseRemoteInput(s);
    return;
  }
  await safePage(s);
  if (!s.edit && !['mousemove', 'wheel'].includes(event.kind)) {
    throw new Error('Editing was not authorized for this session');
  }
  s.heldInputs ||= new Set();
  const button = (b: unknown) => (b === 'right' || b === 'middle' ? b : 'left') as 'left' | 'right' | 'middle';
  const cdp = await inputCdp(s);
  if (event.kind === 'mousemove') {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: event.x,
      y: event.y,
      button: s.heldInputs.has('mouse:left') ? 'left' : 'none',
      buttons: s.heldInputs.has('mouse:left') ? 1 : 0,
      clickCount: 0,
      modifiers: 0,
    });
  } else if (event.kind === 'mousedown' || event.kind === 'mouseup') {
    await cdp.send('Input.dispatchMouseEvent', {
      type: event.kind === 'mousedown' ? 'mousePressed' : 'mouseReleased',
      x: event.x,
      y: event.y,
      button: button(event.button),
      clickCount: 1,
      modifiers: 0,
    });
    if (event.kind === 'mousedown') s.heldInputs.add('mouse:' + button(event.button));
    else s.heldInputs.delete('mouse:' + button(event.button));
    s.cursor = { x: event.x / 1280, y: event.y / 800, kind: 'click', at: Date.now() };
  } else if (event.kind === 'wheel') {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: event.x,
      y: event.y,
      deltaX: finite(event.deltaX, -2000, 2000),
      deltaY: finite(event.deltaY, -2000, 2000),
      modifiers: 0,
    });
  } else if (event.kind === 'keydown' || event.kind === 'keyup') {
    if (typeof event.key !== 'string' || event.key.length > 32 || typeof event.code !== 'string' || event.code.length > 32) return;
    const protectedField = await s.page
      .evaluate(() => {
        const e = document.activeElement;
        return !!e && (e.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]') || !!e.closest('[data-sensitive],[data-private]'));
      })
      .catch(() => true);
    if (protectedField) return;
    const modifiers = finite(event.modifiers, 0, 15) | 0;
    if (event.kind === 'keydown') {
      const text = event.text && event.text.length === 1 && !(modifiers & 6) ? event.text : '';
      await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: event.key, code: event.code, text, modifiers });
      s.heldInputs.add('key:' + event.key);
    } else {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: event.key, code: event.code, modifiers });
      s.heldInputs.delete('key:' + event.key);
    }
  }
}
