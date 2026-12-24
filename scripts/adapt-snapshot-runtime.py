from pathlib import Path
p=Path('/home/ubuntu/worktrees/106cee05f0/marketing_app/nextjs_space/lib/browser-vision/remote-browser.ts')
s=p.read_text()
s=s.replace("import type { CDPSession } from 'playwright-core';", "import type { CDPSession } from 'playwright-core';\nimport { ScreenshotConflict, imageToViewport, type BrowserSnapshot, type BrowserInput } from './screenshot-contract';")
a=s.index('// ── Screencast registry');b=s.index('const inputSessions',a)
s=s[:a]+'''// Notifications publish discrete snapshots only; there is no timed capture loop.
type SnapshotStatus = { blocked: true; message: string };
type SnapshotSub = { send: (f: BrowserSnapshot | SnapshotStatus) => void; close: () => void };
const subscribers = new Map<string, Set<SnapshotSub>>();
const captureTimers = new Map<string, ReturnType<typeof setTimeout>>();
'''+s[b:]
s=s.replace("  humanControl?: boolean; controlVersion?: number; heldInputs?: Set<string>;", "  humanControl?: boolean; controlVersion?: number; heldInputs?: Set<string>;\n  snapshot?: BrowserSnapshot; snapshotSequence?: number; lastActionId?: string; eventSequence?: number;\n  inputReceipts?: Map<string, { state: 'started' | 'completed' | 'failed'; screenshotId?: string }>;\n  tabs?: WeakMap<Page, string>; userChanges?: string[];")
s=s.replace("viewport: { width: 1280, height: 800 }, serviceWorkers", "viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, serviceWorkers")
s=s.replace("    const page = await context.newPage();", "    const page = await context.newPage();")
s=s.replace("    page.on('framenavigated', f => { if (f === page.mainFrame()) s.pageVersion++; });", '''    await context.exposeBinding('__npBrowserChanged', ({ page: changedPage }) => { if (changedPage === s.page) invalidateSnapshot(s); });
    await context.addInitScript(() => {
      let queued = false;
      const changed = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; void (window as any).__npBrowserChanged().catch(() => {}); }, 80); };
      const observe = () => {
        new MutationObserver(records => { if (records.some(r => r.type !== 'attributes' || !r.attributeName?.startsWith('data-np-'))) changed(); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
        addEventListener('scroll', changed, true); addEventListener('input', changed, true);
      };
      if (document.documentElement) observe(); else addEventListener('DOMContentLoaded', observe, { once: true });
    });
    const watchPage = (p: Page) => { p.on('framenavigated', f => { if (p === s.page && f === p.mainFrame()) invalidateSnapshot(s); }); p.on('crash', () => { s.status = 'failed'; s.snapshot = undefined; }); };
    watchPage(page); context.on('page', watchPage);''')
s=s.replace("    return s;\n  } catch (e)", "    await remoteFrame(s);\n    return s;\n  } catch (e)")
s=s.replace("  const sc = screencasts.get(id); if (sc) { stopEntry(id, sc); for (const sub of sc.subs) sub.close(); sc.subs.clear(); }", "  clearTimeout(captureTimers.get(id)); captureTimers.delete(id);\n  for (const sub of subscribers.get(id) || []) sub.close(); subscribers.delete(id); s.snapshot = undefined;")
s=s.replace("export async function remoteFrame(s: RemoteBrowser) {\n  await safePage(s);", "export async function remoteFrame(s: RemoteBrowser, force = false): Promise<BrowserSnapshot> {\n  await safePage(s);\n  if (!force && s.snapshot && s.snapshot.page_version === s.pageVersion) return s.snapshot;\n  const version = s.pageVersion, page = s.page;\n  const viewport = page.viewportSize() || { width: 1280, height: 800 };")
s=s.replace("fullPage: false, animations: 'disabled'", "fullPage: false, scale: 'css', animations: 'disabled'")
s=s.replace("    return { image: 'data:image/jpeg;base64,' + image.toString('base64'), at: Date.now(), width:1280, height:800, cursor:s.cursor };", '''    if (page !== s.page || version !== s.pageVersion) throw new ScreenshotConflict('Page changed during capture; request a new screenshot');
    s.tabs ||= new WeakMap(); if (!s.tabs.has(page)) s.tabs.set(page, crypto.randomUUID());
    const at = Date.now(), url = new URL(page.url());
    const frame: BrowserSnapshot = { image: 'data:image/jpeg;base64,' + image.toString('base64'), at, width: viewport.width, height: viewport.height, cursor: s.cursor,
      screenshot_id: crypto.randomUUID(), browser_session_id: s.id, task_id: s.id, tab_id: s.tabs.get(page)!, captured_at: new Date(at).toISOString(),
      viewport_width: viewport.width, viewport_height: viewport.height, device_scale_factor: 1, image_width: viewport.width, image_height: viewport.height,
      url: url.origin + url.pathname, page_title: redact(await page.title()).slice(0, 200), action_id: s.lastActionId,
      sequence_number: s.snapshotSequence = (s.snapshotSequence || 0) + 1, page_version: version };
    s.snapshot = frame;
    for (const sub of subscribers.get(s.id) || []) { try { sub.send(frame); } catch { sub.close(); } }
    return frame;''')
a=s.index('// Masked capture streaming');b=s.index('export async function releaseRemoteInput',a)
s=s[:a]+'''export function invalidateSnapshot(s: RemoteBrowser) {
  s.pageVersion++;
  if (!subscribers.get(s.id)?.size || captureTimers.has(s.id) || !INTERACTIVE_STATES.includes(s.status)) return;
  // One debounced capture per change burst, never capture again just because time passed.
  const timer = setTimeout(() => {
    captureTimers.delete(s.id);
    void withRemotePage(s, () => remoteFrame(s)).catch(() => {
      s.snapshot = undefined;
      for (const sub of subscribers.get(s.id) || []) sub.send({ blocked: true, message: 'Screenshot unavailable or protected. Request a fresh screenshot when ready.' });
    });
  }, 600);
  timer.unref?.(); captureTimers.set(s.id, timer);
}
export function assertSnapshot(s: RemoteBrowser, id: string, sequence: number) {
  const f = s.snapshot;
  if (!f || f.screenshot_id !== id || f.sequence_number !== sequence || f.page_version !== s.pageVersion || f.tab_id !== s.tabs?.get(s.page)) throw new ScreenshotConflict('The page changed. Refresh the screenshot before acting.');
  return f;
}
export async function subscribeSnapshots(s: RemoteBrowser, sub: SnapshotSub) {
  let group = subscribers.get(s.id); if (!group) subscribers.set(s.id, group = new Set());
  group.add(sub);
  try { const frame = await withRemotePage(s, () => remoteFrame(s)); sub.send(frame); }
  catch { sub.send({ blocked: true, message: 'Screenshot unavailable or protected.' }); }
  return () => { group!.delete(sub); if (!group!.size) { subscribers.delete(s.id); clearTimeout(captureTimers.get(s.id)); captureTimers.delete(s.id); } };
}

/** Validated human actions share the page lock and viewport with agent actions. */
export async function executeHumanAction(s: RemoteBrowser, event: BrowserInput) {
  if (!s.humanControl || s.status !== 'paused' || s.expiresAt <= Date.now()) throw new ScreenshotConflict('Take control before sending input');
  if (event.kind === 'release') { await releaseRemoteInput(s); return; }
  await safePage(s);
  const f = s.snapshot!;
  const point = (x: number, y: number) => imageToViewport(x, y, { width: f.image_width, height: f.image_height }, { width: f.viewport_width, height: f.viewport_height });
  if (!s.edit && ['click','drag','type_text','press_key'].includes(event.kind)) throw new Error('Editing was not authorized for this session');
  if ('x' in event) {
    const p = point(event.x, event.y);
    const blocked = await s.page.evaluate(({x,y}) => { const el = document.elementFromPoint(x,y); return !el || !!el.closest('[data-sensitive],[data-private],iframe') || el.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]'); }, p);
    if (blocked) throw new Error('Protected target');
    await s.page.mouse.move(p.x, p.y);
    if (event.kind === 'click') await s.page.mouse.click(p.x, p.y, { button: event.button, clickCount: event.clickCount });
    if (event.kind === 'drag') { const end = point(event.endX,event.endY); await s.page.mouse.down(); try { await s.page.mouse.move(end.x,end.y,{steps:8}); } finally { await s.page.mouse.up(); } }
    if (event.kind === 'scroll') await s.page.mouse.wheel(event.deltaX,event.deltaY);
    s.cursor = { x:p.x/f.viewport_width,y:p.y/f.viewport_height,kind:event.kind==='click'?'click':'hover',at:Date.now(),actor:'user' };
  }
  if (event.kind === 'type_text' || event.kind === 'press_key') {
    const protectedField = await s.page.evaluate(() => { const e = document.activeElement; return !!e && (e.matches('input[type=password],[autocomplete*=cc-],[autocomplete=one-time-code]') || !!e.closest('[data-sensitive],[data-private],iframe')); });
    if (protectedField || (event.kind === 'type_text' && hasSensitiveRequest(event.text))) throw new Error('Sensitive input is not allowed');
    if (event.kind === 'type_text') await s.page.keyboard.insertText(event.text); else await s.page.keyboard.press(event.key);
  }
  if (event.kind === 'navigate') { const u = publicUrl(event.url); s.origins.add(u.origin); await s.page.goto(destination(s,event.url),{waitUntil:'domcontentloaded'}); }
  if (event.kind === 'back') await s.page.goBack({waitUntil:'domcontentloaded'});
  if (event.kind === 'forward') await s.page.goForward({waitUntil:'domcontentloaded'});
  if (event.kind === 'reload') await s.page.reload({waitUntil:'domcontentloaded'});
  // Bounded paint settling catches scrolling and DOM updates without a long arbitrary sleep.
  await s.page.evaluate(() => new Promise<void>(resolve => { let done=false; const end=()=>{if(!done){done=true;resolve();}}; requestAnimationFrame(()=>requestAnimationFrame(end)); setTimeout(end,200); })).catch(()=>{});
  invalidateSnapshot(s);
  s.userChanges = [...(s.userChanges || []), event.kind].slice(-20);
}

'''+s[b:]
p.write_text(s)
