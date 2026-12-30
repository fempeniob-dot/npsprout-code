'use client';
import Image from 'next/image';
import { correlatedFrame, newerAction, type CorrelatedFrame } from '@/lib/browser-vision/frame-correlation';
import { selectFeedSession } from '@/lib/browser-vision/session-selection';
import { useEffect, useRef, useState } from 'react';
import { Check, Circle, Expand, Globe, Loader2, Monitor, MousePointer2, Pause, Play, RotateCw, Square, X, AlertCircle } from 'lucide-react';
import { AI_AGENTS, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { AgentAvatar } from './primitives';
import { postJson } from '@/lib/browser-vision/visionTool';
import { readApiResponse } from '@/lib/api-response';
import { BrowserSnapshotControls, SnapshotPointer } from './browser-snapshot-controls';
import RemoteBrowserLauncher from './remote-browser-launcher';
import ResearchSources from './research-sources';
import { panelToImage, type BrowserSnapshot, type BrowserInput } from '@/lib/browser-vision/screenshot-contract';
import { HumanIdleResume } from '@/lib/browser-vision/human-idle-resume';
import { LIVE_FEED_AUTH_WINDOW_MS, type FeedSession, type FeedConnection, type FeedPacket, type FeedCommand, type FeedCursor, type FeedAction } from '@/lib/browser-vision/live-feed-types';
import { INITIAL_SCREENSHOT_VIEW, reduceScreenshot, stageBadge, presenceFor, presenceTone, PRESENCE_LABEL, type ScreenshotSignal, type ScreenshotView } from '@/lib/browser-vision/screenshot-state';
import { statusDialogue, type DialogueKey } from '@/lib/ai-team/status-dialogues';

const TONE_COLOR = { user: '#23864f', warn: '#b8862b', danger: '#a35a3b', neutral: '#e7e1d6' } as const;
const BADGE_CLASS = { ok: 'bg-[#23864f] text-white', busy: 'bg-[#14362a] text-white', warn: 'bg-[#fbf3ee] text-[#a35a3b] ring-1 ring-[#e9d9cf]', neutral: 'bg-white text-[#4a5a52] ring-1 ring-[#e7e1d6]' } as const;
function duration(ms?: number) { return typeof ms === 'number' && ms > 0 ? (ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`) : null; }

function relative(at: string, now: number) {
  const seconds = Math.max(0, Math.floor((now - new Date(at).getTime()) / 1000));
  return seconds < 10 ? 'Now' : seconds < 60 ? `${seconds}s ago` : `${Math.floor(seconds / 60)}m ago`;
}
export function useVisualSessions(enabled = true) {
  const [sessions, setSessions] = useState<FeedSession[]>([]);
  useEffect(() => {
    if (!enabled) { setSessions([]); return; }
    let disposed = false, busy = false;
    const refresh = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try { const r = await fetch('/api/agent/live-feed', { cache: 'no-store' }); const d = await readApiResponse(r); if (!Array.isArray(d.sessions)) throw new Error('Invalid live-feed session list'); if (!disposed) setSessions(d.sessions); }
      catch (error) { console.error('[live-feed/sessions]', error); if (!disposed) setSessions([]); }
      finally { busy = false; }
    };
    void refresh(); const timer = setInterval(refresh, 4000);
    window.addEventListener('np:browser-activity', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { disposed = true; clearInterval(timer); window.removeEventListener('np:browser-activity', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [enabled]);
  return sessions;
}

type StreamFrame = BrowserSnapshot;
/** Discrete screenshot updates, not a continuous video stream. */
function useSnapshotUpdates(executionId: string | null | undefined, agentId: string, viewerPage: string, onFrame: (f: StreamFrame) => void, onBlocked: (message: string) => void) {
  const handlers = useRef({ onFrame, onBlocked });
  handlers.current = { onFrame, onBlocked };
  useEffect(() => {
    if (!executionId || typeof EventSource === 'undefined') return;
    let disposed = false;
    const params = new URLSearchParams({ executionId, agentId, viewerPage });
    const src = new EventSource('/api/agent/browser-stream?' + params.toString());
    src.onmessage = (e) => {
      if (disposed) return;
      try {
        const f = JSON.parse(e.data);
        if (typeof f?.image === 'string' && f.image.startsWith('data:image/jpeg;base64,') && f.image.length < 1_300_000) handlers.current.onFrame(f);
        else if (f?.blocked) handlers.current.onBlocked(typeof f.message === 'string' ? f.message : 'Live frames are withheld on this page.');
        else if (f?.ended) src.close();
      } catch { /* ignore malformed packet */ }
    };
    // On error fall back to the periodic-image polling path (no automatic reconnect storm).
    src.onerror = () => { if (!disposed) src.close(); };
    return () => { disposed = true; src.close(); };
  }, [executionId, agentId, viewerPage]);
}

export default function EmbeddedLiveFeed({ userId, agentId, onAgent, onClose, sessions, compact = false, controlsOnly = false, executionId: pinned = null }: { userId: string; agentId: string; onAgent: (id: string) => void; onClose: () => void; sessions: FeedSession[]; /** Minimized in-chat mode: hides the header/timeline, renders nothing when the pinned session is gone. */ compact?: boolean; controlsOnly?: boolean; /** Prefer this execution when it is among the agent's sessions. */ executionId?: string | null }) {
  const team = AI_AGENTS.find(a => a.id === agentId || a.copilotAgentId === agentId);
  const copilotId = team?.copilotAgentId || agentId;
  const name = team?.name || sessions.find(s => s.agentId === copilotId)?.agentName || agentId;
  const avatar = (size: number) => team ? <AgentAvatar agent={team} size={size} /> : <Monitor style={{width:size,height:size}} className="shrink-0 text-[#23864f]" />;
  const options = [...AI_AGENTS.map(a=>({id:a.id,name:a.name})), ...Array.from(new Map(sessions.filter(s=>!AI_AGENTS.some(a=>a.copilotAgentId===s.agentId)).map(s=>[s.agentId,{id:s.agentId,name:s.agentName||s.agentId}])).values())];
  const [chosenExecution, setChosenExecution] = useState<string | null>(null);
  const candidates = sessions.filter(s => s.agentId === copilotId);
  const session = selectFeedSession(candidates, copilotId, chosenExecution || pinned);
  const [frames, setFrames] = useState<CorrelatedFrame[]>([]);
  const selectedExecution = useRef(session?.executionId); selectedExecution.current = session?.executionId;
  const actionRef = useRef<FeedAction | null>(null);
  const packetAt = useRef(0);
  const [transport, setTransport] = useState<'connecting'|'connected'|'disconnected'|'blocked'>('connecting');
  const [shown, setShown] = useState<number | null>(null);
  const [connection, setConnection] = useState<FeedConnection | null>(null);
  const [frame, setFrame] = useState<(Partial<BrowserSnapshot> & {image:string;at:number}) | null>(null);
  const currentFrame = useRef<CorrelatedFrame|null>(null);
  // Screenshot state machine (capture → persist → deliver → render). A failed or pending newer capture keeps the last good frame.
  const viewRef = useRef<ScreenshotView>(INITIAL_SCREENSHOT_VIEW);
  const [view, setView] = useState<ScreenshotView>(INITIAL_SCREENSHOT_VIEW);
  const signal = (s: ScreenshotSignal) => { viewRef.current = reduceScreenshot(viewRef.current, s); setView(viewRef.current); };
  const [actions, setActions] = useState<FeedAction[]>([]);
  const [currentAction, setCurrentAction] = useState<FeedAction | null>(null);
  const accent = team?.ink || '#23864f', accentTint = team?.tint || '#e3f4ea';
  /** Frames are accepted in sequence order only; a late or duplicate frame never replaces a newer one. */
  const acceptFrame = (f: Partial<BrowserSnapshot> & { image: string; at?: number }, sequence?: number) => {
    const at = f.at as number, next = { ...f, at, sequence_number: sequence ?? f.sequence_number };
    if (!selectedExecution.current || !correlatedFrame(currentFrame.current, next, selectedExecution.current, copilotId)) return false;
    signal({ type:'frame', sequence:next.sequence_number, at }); currentFrame.current = next; setFrame(next);
    if (next.action) announce(next.action);
    if (actionRef.current && next.action_id !== actionRef.current.id) signal({type:'stage',stage:'capture_queued'});
    if (!actionRef.current || next.action_id === actionRef.current.id) setCursor(next.cursor || null);
    packetAt.current = Date.now(); setTransport('connected'); return true;
  };
  const announce = (a: FeedAction) => {
    if (!selectedExecution.current || !newerAction(actionRef.current, a, selectedExecution.current, copilotId)) return;
    actionRef.current = a;
    if (a.status === 'started') signal({type:'stage',stage:'capture_queued'});
    setCurrentAction(a); setActions(p => [...p.filter(x => x.sequence !== a.sequence), a].slice(-12));
    if (typeof a.x === 'number' && typeof a.y === 'number') setCursor({ x: a.x, y: a.y, kind: a.kind === 'click' || a.kind === 'select' ? 'click' : 'target', at: a.at, actor: 'agent' });
  };
  const [inputBusy,setInputBusy]=useState(false);
  const pointerStart=useRef<{x:number;y:number;screenshotId:string;sequence:number;panelPoint:{x:number;y:number}}|null>(null);
  const [cursor,setCursor]=useState<FeedCursor|null>(null);
  const [notice, setNotice] = useState('');
  const [state, setState] = useState('connecting');
  const [pending, setPending] = useState<string | null>(null);
  const [stopConfirm, setStopConfirm] = useState(false);
  const [now, setNow] = useState(0);
  const region = useRef<HTMLElement>(null);
  const [interactive, setInteractive] = useState(false);
  const inputQueue = useRef<Promise<unknown>>(Promise.resolve());
  const lastMove = useRef(0);
  const idleResume = useRef<HumanIdleResume>();
  const handback = useRef<() => void>(() => {});
  const inputEpoch = useRef(0);
  const inputCount = useRef(0);
  const controlBusy = useRef(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const idle = new HumanIdleResume(() => handback.current()); idleResume.current = idle;
    const visibility = () => { setVisible(!document.hidden); idle.setVisible(!document.hidden && document.hasFocus()); };
    visibility(); document.addEventListener('visibilitychange', visibility); window.addEventListener('blur', visibility); window.addEventListener('focus', visibility);
    return () => { idle.disarm(); inputEpoch.current++; document.removeEventListener('visibilitychange', visibility); window.removeEventListener('blur', visibility); window.removeEventListener('focus', visibility); };
  }, []);
  const streamAt = useRef(0);
  const [viewerPage, setViewerPage] = useState('');
  useEffect(() => { setViewerPage(location.pathname); }, []);
  const channel = useRef<BroadcastChannel | null>(null);
  const viewerIdentity = useRef('');
  const commandTimer = useRef<ReturnType<typeof setTimeout>>();
  const commandId = useRef<string | null>(null);
  const reportedResearch = useRef('');
  useEffect(() => {
    if (!connection?.researchMessageId || connection.session.executionId !== session?.executionId || reportedResearch.current === connection.researchMessageId) return;
    reportedResearch.current = connection.researchMessageId;
    window.dispatchEvent(new CustomEvent('np:team-conversation-updated', { detail: { agentId: team?.id || agentId } }));
  }, [connection?.researchMessageId, connection?.session.executionId, session?.executionId, team?.id, agentId]);

  useEffect(() => {
    actionRef.current=null; commandId.current=null; packetAt.current=Date.now(); setTransport('connecting');
    currentFrame.current=null; setCursor(null); setConnection(null); setFrame(null); setNotice(''); setState('connecting'); setPending(null); setStopConfirm(false); signal({ type: 'reset' }); setActions([]); setCurrentAction(null);
    const executionId = session?.executionId;
    if (!executionId) return;
    let disposed = false, busy = false, authorizedUntil = 0;
    const viewerId = crypto.randomUUID(); viewerIdentity.current = viewerId;
    const abort = new AbortController();
    const unwatch = () => { channel.current?.postMessage({ type: 'unwatch', viewerId, executionId, agentId: copilotId }); currentFrame.current=null; signal({type:'reset'}); setFrame(null); setFrames([]); setShown(null); };
    const watch = () => channel.current?.postMessage({ type: 'watch', viewerId, executionId, agentId: copilotId, width: Math.round(region.current?.clientWidth || 800) });
    async function refresh() {
      if (busy || disposed) return;
      if (document.hidden) { unwatch(); return; }
      busy = true;
      try {
        const d: FeedConnection = await postJson('/api/agent/live-feed', { executionId, agentId: copilotId, viewerPage: location.pathname }, abort.signal);
        if (disposed) return;
        if (d.userId !== userId || d.session.executionId !== executionId || d.session.agentId !== copilotId) throw new Error('Session identity changed. Reopen the feed.');
        authorizedUntil = Date.now() + LIVE_FEED_AUTH_WINDOW_MS; setConnection(d); setState(d.session.state);
        if(d.session.adapter==='headless' && !d.session.userControl && !controlBusy.current) { setInteractive(false); idleResume.current?.disarm(); }
        if(d.session.adapter==='headless'){
          channel.current?.close(); channel.current=null;
          // Polling retrieves the cached current screenshot; it does not schedule captures.
          if(d.session.state==='waiting_for_user'){setFrame(null);setFrames([]);setShown(null);currentFrame.current=null;setTransport('blocked');signal({type:'stage',stage:'no_screenshot'});return;}
          const f=await postJson('/api/agent/browser',{action:'frame',executionId,agentId:copilotId,viewerPage:location.pathname},abort.signal);
          if(!disposed&&!document.hidden&&f.image?.startsWith('data:image/jpeg;base64,')&&f.image.length<1_300_000){if(f.browser_session_id===executionId && f.agent_id===copilotId){packetAt.current=Date.now();setTransport('connected');} if(acceptFrame(f))setNotice('');}
          return;
        }
        if (!d.channel) { unwatch(); channel.current?.close(); channel.current = null; return; }
        if (!channel.current) {
          if (typeof BroadcastChannel === 'undefined') throw new Error('This browser does not support the tab-session viewer.');
          const bc = new BroadcastChannel(d.channel); channel.current = bc;
          bc.onmessage = ({ data: packet }: MessageEvent<FeedPacket>) => {
            if (disposed || document.hidden || Date.now() > authorizedUntil || packet.executionId !== executionId || packet.agentId !== copilotId) return;
            if (currentFrame.current?.publisherId && packet.publisherId !== currentFrame.current.publisherId) return;
            packetAt.current=Date.now();
            if (packet.type === 'status' && packet.state === 'connected') { setTransport('connected'); return; }
            if (packet.type === 'frame' && typeof packet.image === 'string' && packet.image.startsWith('data:image/jpeg;base64,') && packet.image.length < 1_300_000 && Number.isFinite(packet.at)) { if (acceptFrame(packet, packet.sequence)) setNotice(''); }
            if(packet.type==='cursor')setCursor(packet.cursor);
            if(packet.type==='action')announce(packet.action);
            if (packet.type === 'status') {
              if (packet.stage) signal({ type: 'stage', stage: packet.stage, message: packet.message });
              // Only a lost authorization (no stage) erases the last screenshot; a failed newer capture keeps it and marks it stale.
              if (packet.state === 'unavailable') { currentFrame.current=null; setTransport('blocked'); setFrame(null); setFrames([]); setShown(null); setCursor(null); signal({ type: 'stage', stage: 'no_screenshot' }); }
              if (packet.message) setNotice(packet.message);
              if (packet.state === 'ended') setTransport('disconnected');
              if (packet.state !== 'capturing' && packet.state !== 'capture_failed' && packet.state !== 'history_unavailable') setState(packet.state);
            }
            if (packet.type === 'ack' && packet.requestId === commandId.current) { commandId.current=null; clearTimeout(commandTimer.current); setPending(null); if (!packet.ok) setNotice('The session did not accept that control. No retry was sent.'); }
          };
        }
        watch();
      } catch (error) {
        if (!disposed) console.error('[live-feed/connection]', error);
        if (!disposed) { authorizedUntil = 0; currentFrame.current=null; setTransport('disconnected'); setConnection(null); unwatch(); channel.current?.close(); channel.current = null; setNotice('Cannot authorize this session. It may have ended, expired, or your access may have changed.'); setState('unavailable'); }
      } finally { busy = false; }
    }
    void refresh(); const timer = setInterval(refresh, 3500);
    document.addEventListener('visibilitychange', refresh);
    return () => { disposed = true; abort.abort(); clearInterval(timer); clearTimeout(commandTimer.current); document.removeEventListener('visibilitychange', refresh); channel.current?.postMessage({ type: 'unwatch', viewerId, executionId, agentId: copilotId }); channel.current?.close(); channel.current = null; };
  }, [session?.executionId, copilotId, userId]);
  // Masked SSE capture stream; periodic polling stays as fallback.
  useSnapshotUpdates(
    session?.adapter === 'headless' && viewerPage && visible && connection?.userId === userId ? session.executionId : null,
    copilotId, viewerPage,
    (f) => { if (document.hidden) return; streamAt.current = Date.now(); if (acceptFrame(f)) setNotice(''); },
    (message) => { streamAt.current = 0; currentFrame.current=null; setTransport('blocked'); setFrame(null); setFrames([]); setShown(null); signal({ type: 'stage', stage: 'no_screenshot', message }); setInteractive(false); inputEpoch.current++; idleResume.current?.disarm(); setNotice(message); },
  );
  useEffect(() => { setInteractive(false); idleResume.current?.disarm(); inputEpoch.current++; streamAt.current = 0; }, [session?.executionId, userId]);
  useEffect(() => { if (['finished','stopped','failed','unavailable','waiting_for_user','waiting_for_approval'].includes(state)) { setInteractive(false); idleResume.current?.disarm(); inputEpoch.current++; } }, [state]);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => { setNow(Date.now()); if (packetAt.current && Date.now()-packetAt.current>LIVE_FEED_AUTH_WINDOW_MS) setTransport(t=>t==='blocked'?t:'disconnected'); }, 1000); return () => clearInterval(t); }, []);
  useEffect(() => { setFrames([]); setShown(null); }, [session?.executionId]);
  useEffect(() => { if (frame) setFrames(p => (p.at(-1)?.at === frame.at ? p : [...p, frame].slice(-5))); }, [frame]);
  // A screenshot remains useful while the agent thinks; freshness is shown as capture time, not a video timeout.
  const live = !!frame && !!connection;
  const active = !!session && ['running','paused','waiting_for_approval','waiting_for_user'].includes(state);
  const canClose = !!session && state!=='stopped';
  const latest = connection?.events.at(-1);
  const presence = presenceFor(session, latest, view, interactive);
  const tone = presenceTone(presence);
  const toneColor = tone === 'agent' ? accent : TONE_COLOR[tone];
  const outside = latest?.external ? latest : null;
  const dialogueKey: DialogueKey = outside ? (outside.tool === 'web_search' ? 'searching' : 'external') : view.stale && presence === 'working' ? 'screenshot_stale' : presence;
  const dialogue = team ? statusDialogue(team.id, dialogueKey, (connection?.events.length || 0) + actions.length) : undefined;
  const activityLabel = currentAction && Date.now() - currentAction.at < 15000 ? currentAction.label : latest?.label;
  const lastActionLabel = currentAction?.label || latest?.label;
  /** Empty-state copy follows the real stage; it never says "waiting" while actions are already happening. */
  const emptyCopy = !session ? 'No visual session' : presence === 'paused' ? 'Execution paused' : presence === 'waiting_for_user' ? 'Waiting for your answer' : lastActionLabel && view.stage !== 'no_screenshot' ? `Capturing after "${lastActionLabel}"…` : lastActionLabel ? `Working: ${lastActionLabel}` : view.stage === 'capture_failed' ? 'Screenshot could not be captured' : ['completed','stopped','failed'].includes(presence) ? 'Session ended' : 'Opening the work area…';
  const badge = shown === null && (transport === 'blocked' || transport === 'disconnected') ? {text:transport === 'blocked' ? 'BLOCKED' : 'DISCONNECTED',tone:'warn' as const} : stageBadge(view, { replay: shown !== null, userControl: interactive && live });
  const panelStyle = { borderColor: toneColor, boxShadow: `0 0 0 1px ${toneColor}1f, inset 0 1px 2px rgba(20,54,42,.06)` };
  async function control(command: FeedCommand) {
    if (!session || pending) return;
    idleResume.current?.disarm(); inputEpoch.current++; setInteractive(false);
    setPending(command); setNotice('');
    try {
      const d: FeedConnection = await postJson('/api/agent/live-feed', { executionId: session.executionId, agentId: copilotId, viewerPage: location.pathname });
      if(selectedExecution.current!==session.executionId)return;
      if(d.userId!==userId||d.session.executionId!==session.executionId||d.session.agentId!==copilotId)throw new Error('Unavailable');
      if(d.session.adapter==='headless'){await postJson('/api/agent/browser',{action:command,executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname});setPending(null);window.dispatchEvent(new CustomEvent('np:browser-activity'));if(command==='stop')window.dispatchEvent(new CustomEvent('np:team-conversation-updated',{detail:{agentId:team?.id||agentId}}));return;}
      if(!d.channel||!channel.current)throw new Error('Unavailable');
      commandId.current = crypto.randomUUID();
      channel.current.postMessage({ type: 'command', command, requestId: commandId.current, executionId: session.executionId, agentId: copilotId });
      commandTimer.current = setTimeout(() => { commandId.current=null; setPending(null); setNotice('No acknowledgement from the execution tab. It may be asleep or closed; the command was not retried.'); }, 8000);
    } catch { if(selectedExecution.current===session.executionId) { commandId.current=null; setPending(null); setNotice('This session cannot accept controls right now.'); } }
  }
  async function approve(action:'approve'|'reject'){
    if(!session||!connection?.approval||pending)return;
    setPending(action);
    try{await postJson('/api/agent/browser',{action,executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname,approvalId:connection.approval.id});setConnection(p=>p?{...p,approval:undefined}:p);window.dispatchEvent(new CustomEvent('np:browser-activity'));}
    catch{setNotice('This action could not be accepted. It may have expired or the page changed. No retry was sent.');}
    finally{setPending(null);}
  }
  async function refreshScreenshot() {
    if(!session)return;
    if(session.adapter!=='headless') { channel.current?.postMessage({type:'snapshot_request',viewerId:viewerIdentity.current,executionId:session.executionId,agentId:copilotId}); setNotice('Screenshot requested from the agent work area.'); return; }
    signal({type:'stage',stage:'capture_queued'});
    try { const f=await postJson('/api/agent/browser',{action:'frame',refresh:true,executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname}); if(f.image){if(!acceptFrame(f))signal({type:'stage',stage:'available'});setNotice('');} else signal({type:'stage',stage:'capture_failed',message:'No new screenshot was returned.'}); }
    catch {signal({type:'stage',stage:'capture_failed'});setNotice('Screenshot could not refresh. No browser action was repeated.');}
  }
  function sendInput(event: BrowserInput, basis?: {screenshotId:string;sequence:number;panelPoint?:{x:number;y:number}}) {
    if(!session||!interactive||!live||shown!==null)return;
    if(inputCount.current>=20){setNotice('Wait for the current browser action to finish.');return;}
    idleResume.current?.touch();
    const epoch=inputEpoch.current, original=currentFrame.current;
    inputCount.current++;setInputBusy(true);
    inputQueue.current=inputQueue.current.then(async()=>{
      if(epoch!==inputEpoch.current)return;
      // Coordinates stay bound to the image actually clicked; predictable keyboard actions
      // run serially against the acknowledged result of the preceding key.
      const f=['type_text','press_key'].includes(event.kind)?currentFrame.current:original;
      if(!f?.screenshot_id)return;
      const r=await postJson('/api/agent/browser-input',{executionId:session.executionId,agentId:copilotId,viewerPage:location.pathname,actionId:crypto.randomUUID(),screenshotId:basis?.screenshotId||f.screenshot_id,sequence:basis?.sequence||f.sequence_number,panelPoint:basis?.panelPoint,event},AbortSignal.timeout(15000));
      if(r.frame)acceptFrame(r.frame);else await refreshScreenshot();
      window.dispatchEvent(new CustomEvent('np:browser-activity'));
    }).catch(error=>{console.error('[browser/action]',error);inputEpoch.current++;idleResume.current?.disarm();setNotice('Action was not confirmed or the screenshot changed. Refresh before trying a new action; no retry was sent.');void refreshScreenshot();}).finally(()=>{inputCount.current--;if(!inputCount.current)setInputBusy(false);});
  }
  async function toggleTakeover() {
    if (!session || pending) return;
    const returning = interactive, auto = state === 'running';
    idleResume.current?.disarm(); controlBusy.current=true; setPending('takeover');
    try {
      await inputQueue.current;
      const result = await postJson('/api/agent/browser', { action: returning ? 'handback' : 'takeover', executionId: session.executionId, agentId: copilotId, viewerPage: location.pathname });
      if(result.frame)acceptFrame(result.frame); setState(result.state); setInteractive(!returning); setShown(null); setNotice('');
      if (!returning) { if (auto) idleResume.current?.arm(); setTimeout(() => (region.current?.querySelector('[data-feed-preview]') as HTMLElement | null)?.focus(), 0); }
      window.dispatchEvent(new CustomEvent('np:browser-activity'));
    } catch(error) { console.error('[live-feed/takeover]',error); setNotice('Control transfer was not confirmed. The agent stays paused; use Hand back or Resume when ready.'); }
    finally { controlBusy.current=false; setPending(null); }
  }
  handback.current = () => { if (interactive && visible && live && shown === null) void toggleTakeover(); };
  const point = (e: {clientX:number;clientY:number;currentTarget:EventTarget}) => {
    const r=(e.currentTarget as HTMLElement).getBoundingClientRect();
    return panelToImage(e.clientX-r.left,e.clientY-r.top,{width:r.width,height:r.height},{width:frame?.width||1280,height:frame?.height||800});
  };
  const inputHandlers = interactive && live && shown===null ? {
    tabIndex:0,
    onPointerDown:(e:React.PointerEvent<HTMLDivElement>)=>{const p=point(e),f=currentFrame.current;if(!p||!f?.screenshot_id||inputCount.current)return;e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();pointerStart.current={...p,screenshotId:f.screenshot_id,sequence:f.sequence_number!,panelPoint:{x:e.clientX-r.left,y:e.clientY-r.top}};idleResume.current?.hold('pointer');},
    onPointerUp:(e:React.PointerEvent<HTMLDivElement>)=>{const start=pointerStart.current,end=point(e);pointerStart.current=null;idleResume.current?.release('pointer');if(!start||!end)return;const drag=Math.hypot(start.x-end.x,start.y-end.y)>8;sendInput(drag?{kind:'drag',x:start.x,y:start.y,endX:end.x,endY:end.y}:{kind:'click',x:end.x,y:end.y,button:e.button===2?'right':e.button===1?'middle':'left',clickCount:1},start);},
    onPointerCancel:()=>{pointerStart.current=null;idleResume.current?.release('pointer');},
    onContextMenu:(e:React.MouseEvent<HTMLDivElement>)=>e.preventDefault(),
    onWheel:(e:React.WheelEvent<HTMLDivElement>)=>{const p=point(e);if(p&&!inputCount.current)sendInput({kind:'scroll',...p,deltaX:Math.max(-2000,Math.min(2000,e.deltaX)),deltaY:Math.max(-2000,Math.min(2000,e.deltaY))});},
    onKeyDown:(e:React.KeyboardEvent<HTMLDivElement>)=>{if(e.key==='F5'||e.key==='F12'||['Shift','Control','Meta','Alt'].includes(e.key))return;if((e.ctrlKey||e.metaKey)&&['r','w','t','l'].includes(e.key.toLowerCase()))return;e.preventDefault();idleResume.current?.hold(e.code);if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)sendInput({kind:'type_text',text:e.key});else sendInput({kind:'press_key',key:(e.ctrlKey?'Control+':'')+(e.metaKey?'Meta+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.key});},
    onKeyUp:(e:React.KeyboardEvent<HTMLDivElement>)=>idleResume.current?.release(e.code),
  } : {tabIndex:-1};
  const toolbar=session?.adapter==='headless'&&<BrowserSnapshotControls frame={frame} enabled={interactive&&live} busy={inputBusy||!!pending} onAction={sendInput} onRefresh={()=>void refreshScreenshot()}/>;
  const takeoverButton = (small: boolean) => session?.adapter === 'headless' && active && <button type="button" disabled={!!pending || state === 'waiting_for_approval' || !live} aria-pressed={interactive} onClick={() => void toggleTakeover()} className={`inline-flex items-center gap-1 rounded-full border font-semibold disabled:opacity-40 ${small ? 'h-7 px-2.5 text-[11px]' : 'min-h-9 gap-1.5 px-3 text-xs'} ${interactive ? 'border-[#23864f] bg-[#e3f4ea] text-[#14362a]' : 'border-[#e7e1d6] bg-white text-[#4a5a52]'}`}><MousePointer2 className={small ? 'h-3 w-3' : 'h-3.5 w-3.5'} />{interactive ? 'Return to Agent' : 'Take Control'}</button>;
  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await region.current?.requestFullscreen(); }
    catch { setNotice('Full screen is unavailable in this browser or embedded preview.'); }
  }
  const events = connection?.events.slice(-10) || [];
  const replay = shown !== null ? frames[shown] : null;
  const displayed = replay || frame;
  const evidence = displayed && <div data-frame-evidence data-execution={displayed.browser_session_id} data-frame-id={displayed.screenshot_id} data-action-id={displayed.action_id} data-frame-sequence={displayed.sequence_number} className="mt-1 space-y-0.5 text-[10px] text-[#4a5a52]">
    <p className="truncate" title={displayed.url}>{replay ? 'Earlier capture' : 'Captured page'}: {displayed.url || 'URL unavailable'}</p>
    <p>Screenshot {displayed.sequence_number} · <time dateTime={displayed.captured_at}>{new Date(displayed.at).toISOString().slice(11,19)} UTC</time> · {displayed.action ? `${displayed.action.label} · ${displayed.action.status}` : 'No action attached'}</p>
    {!replay && currentAction && currentAction.id !== displayed.action_id && <p>Newer action: {currentAction.label} · {currentAction.status}. Screenshot not yet attached.</p>}
    {!replay && transport === 'disconnected' && <p>Disconnected — this is the last received screenshot, not current activity.</p>}
  </div>;
  const strip = session?.adapter!=='headless' && frames.length > 1 && <div data-feed-strip className="mt-2 flex items-center gap-1.5 overflow-x-auto">{frames.map((f, i) => <button key={f.at} type="button" aria-label={`Action ${i + 1}`} onClick={() => setShown(shown === i ? null : i)} className={`relative h-9 w-14 shrink-0 overflow-hidden rounded-md border ${shown === i ? 'border-[#23864f] ring-1 ring-[#23864f]' : 'border-[#e7e1d6]'}`}><Image src={f.image} alt={`Action ${i + 1}`} fill unoptimized sizes="56px" className="object-cover" /><span className="absolute bottom-0 right-0 rounded-tl bg-[#14362a]/80 px-1 text-[8px] font-bold text-white">{i + 1}</span></button>)}{shown !== null && <button type="button" onClick={() => setShown(null)} className="ml-1 shrink-0 text-[10px] font-semibold text-[#23864f]">Latest screenshot</button>}</div>;
  if (compact) {
    if (!session) return null;
    const shownImage = replay?.image || (live && frame ? frame.image : null);
    return <section ref={region} data-live-feed data-controls-only={controlsOnly || undefined} data-sensitive aria-label={`${name} browser workspace`} className="min-w-0 border-t border-[#e7e1d6] bg-[#f6f7f5] px-3 py-2.5 [&:fullscreen]:overflow-y-auto [&:fullscreen]:bg-white [&:fullscreen]:p-8">
      <div className="mb-2 flex items-center gap-2">{avatar(22)}<p className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[#14362a]">{name} · {session.adapter === 'headless' ? 'separate browser' : 'signed-in work area'}</p><span data-feed-badge className={`rounded-full px-2 py-0.5 text-[9px] font-bold motion-safe:transition-colors motion-safe:duration-200 ${presence === 'completed' ? 'bg-white text-[#4a5a52] ring-1 ring-[#e7e1d6]' : presence === 'stopped' || presence === 'failed' ? 'bg-[#fbf3ee] text-[#a35a3b] ring-1 ring-[#e9d9cf]' : BADGE_CLASS[badge.tone]}`}>{presence === 'completed' ? 'FINISHED' : presence === 'stopped' ? 'STOPPED' : presence === 'failed' ? 'FAILED' : badge.text}</span><button type="button" aria-label="Expand browser workspace" onClick={() => void fullscreen()} className="rounded-full p-1 text-[#4a5a52] hover:bg-white"><Expand className="h-3.5 w-3.5" /></button><button type="button" aria-label="Hide browser workspace" onClick={onClose} className="rounded-full p-1 text-[#4a5a52] hover:bg-white"><X className="h-3.5 w-3.5" /></button></div>
      {toolbar}
      <div data-feed-preview {...inputHandlers} style={{ ...panelStyle, cursor: interactive ? 'crosshair' : 'default', touchAction: interactive ? 'none' : undefined }} className={`relative w-full overflow-hidden rounded-xl border bg-white motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 [&:fullscreen]:max-h-none ${shownImage ? 'aspect-video max-h-28' : 'h-20'}`}>
        {shownImage ? <Image src={shownImage} alt={`${name}'s current redacted browser viewport`} fill unoptimized sizes="(max-width: 768px) 100vw, 420px" className="pointer-events-none object-contain" onLoad={() => signal({ type: 'rendered' })} /> : <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">{['completed','stopped','failed','paused','waiting_for_user'].includes(presence) ? <Monitor className="mb-1 h-4 w-4 text-[#8a948d]" /> : <Loader2 className="mb-1 h-4 w-4 animate-spin" style={{ color: accent }} />}<p className="text-[11px] font-semibold text-[#14362a]">{emptyCopy}</p>{dialogue && <p className="mt-0.5 line-clamp-2 text-[10.5px] italic text-[#4a5a52]">“{dialogue}”</p>}</div>}
        {!replay && live && view.stale && <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center gap-1.5 bg-gradient-to-t from-[#14362a]/70 to-transparent px-3 pb-2 pt-6 text-[10px] font-semibold text-white"><Loader2 className="h-3 w-3 animate-spin" />{view.stage === 'capture_failed' || view.stage === 'delivery_failed' ? 'May be stale — the newest capture failed; showing the last good screenshot' : 'May be stale — updating'}</span>}
        {!replay && outside && <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex max-w-[70%] items-center gap-1.5 truncate rounded-full bg-[#14362a]/85 px-2.5 py-1 text-[10px] font-semibold text-white"><Globe className="h-3 w-3 shrink-0" />{outside.tool === 'web_search' ? 'Searching the web' : 'Outside the app'}{outside.destination ? ` · ${outside.destination}` : ''}</span>}
        {!replay&&live&&transport==='connected'&&cursor&&(!currentAction || currentAction.page===frame?.url)&&<SnapshotPointer cursor={cursor} width={frame?.width||1280} height={frame?.height||800} color={accent} action={currentAction}/>}
      </div>
      {evidence}
      {connection?.session.executionId === session.executionId && connection.session.adapter === 'headless' && <ResearchSources evidence={connection.research} executionId={session.executionId} agentId={copilotId} />}
      {strip}
      <div className="mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 motion-safe:transition-colors motion-safe:duration-200" style={{ backgroundColor: tone === 'agent' ? accentTint : tone === 'user' ? '#e3f4ea' : tone === 'neutral' ? '#f2f6f2' : '#fbf3ee' }} aria-live="polite"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: toneColor }} /><p className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[#14362a]">{PRESENCE_LABEL[presence](name)}</p>{live && frame && <span className="shrink-0 text-[10px] text-[#4a5a52]">{relative(new Date(frame.at).toISOString(), now)}</span>}</div>
      {activityLabel && !['completed','stopped','failed'].includes(presence) && <p className="mt-1 truncate text-[11px] text-[#4a5a52]">{presence === 'user_controlling' ? 'Agent paused while you work' : activityLabel}{outside?.destination ? ` · ${outside.destination}` : ''}</p>}
      {connection?.approval && <div role="alert" className="mt-2 rounded-lg border border-[#e9d9cf] bg-[#fbf3ee] p-2 text-[11px] text-[#14362a]"><p className="font-semibold">Approve: {connection.approval.label}</p><p className="break-all text-[#4a5a52]">{connection.approval.destination}</p><div className="mt-1.5 flex gap-2"><button disabled={!!pending || connection.approval.expiresAt<now} onClick={()=>void approve('approve')} className="rounded-full bg-[#23864f] px-2.5 py-1 font-semibold text-white disabled:opacity-40">Approve</button><button disabled={!!pending} onClick={()=>void approve('reject')} className="rounded-full border px-2.5 py-1">Decline</button></div></div>}
      {connection?.result && ['finished','stopped','failed'].includes(state) && <p role="status" className="mt-2 line-clamp-3 whitespace-pre-wrap text-[11px] text-[#4a5a52]">{connection.result}</p>}
      <div className="mt-2 flex items-center gap-1.5">
        <button type="button" disabled={!active || !!pending || state==='waiting_for_approval' || state==='waiting_for_user'} onClick={() => void control(state === 'paused' ? 'resume' : 'pause')} className="inline-flex h-7 items-center gap-1 rounded-full border border-[#e7e1d6] bg-white px-2.5 text-[11px] font-semibold text-[#14362a] disabled:opacity-40">{pending ? <Loader2 className="h-3 w-3 animate-spin" /> : state === 'paused' ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}{state === 'paused' ? 'Resume' : 'Pause'}</button>
        {stopConfirm ? <><button type="button" onClick={() => { setStopConfirm(false); void control('stop'); }} className="h-7 rounded-full bg-[#a35a3b] px-2.5 text-[11px] font-semibold text-white">Confirm stop</button><button type="button" onClick={() => setStopConfirm(false)} className="text-[11px] text-[#4a5a52]">Keep running</button></> : <button type="button" disabled={!canClose || !!pending} onClick={() => setStopConfirm(true)} className="inline-flex h-7 items-center gap-1 rounded-full border border-[#e7e1d6] bg-white px-2.5 text-[11px] font-semibold text-[#a35a3b] disabled:opacity-40"><Square className="h-3 w-3" />Stop</button>}
        {takeoverButton(true)}
        {interactive && <button type="button" onClick={() => void control('pause')} className="text-[11px] font-semibold text-[#14362a]">Keep paused</button>}
        <span className="ml-auto text-[9.5px] text-[#6b756e]">{session.adapter==='headless'?'Screenshots after actions':'Screenshots after steps'} · not saved</span>
      </div>
      {notice && <p role="status" className="mt-1.5 text-[11px] text-[#a35a3b]">{notice}</p>}
    </section>;
  }
  return <section ref={region} data-live-feed data-sensitive aria-label={`${name} browser workspace`} className="min-w-0 bg-white p-4 sm:p-5 [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-8">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold tracking-tight text-[#14362a]">Agent Screenshots</h2><p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#4a5a52]"><span className="h-1.5 w-1.5 rounded-full motion-safe:transition-colors" style={{ backgroundColor: live ? toneColor : '#9aa39c' }} />Action-linked screenshots · execution history</p></div>
      <div className="flex items-center gap-2">{session && <button type="button" onClick={()=>void refreshScreenshot()} disabled={view.stage === 'capturing' || view.stage === 'capture_queued'} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#e7e1d6] px-3 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2] disabled:opacity-50"><RotateCw className={`h-3.5 w-3.5 ${view.stage === 'capturing' || view.stage === 'capture_queued' ? 'animate-spin' : ''}`} />Refresh</button>}<label className="flex items-center gap-1.5 rounded-full bg-[#f2f6f2] py-1 pl-1.5 pr-2">{avatar(28)}<span className="sr-only">Browser Workspace agent</span><select aria-label="Browser Workspace agent" disabled={!!pinned} value={team?.id || agentId} onChange={e => { setChosenExecution(null); onAgent(e.target.value as string); }} className="max-w-[130px] bg-transparent text-xs font-semibold text-[#14362a] outline-none">{options.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><button type="button" aria-label="Close browser workspace" onClick={onClose} className="rounded-full p-2 text-[#4a5a52] hover:bg-[#f2f6f2]"><X className="h-4 w-4" /></button></div>
    </header>
    {!pinned && candidates.length > 1 && <label className="mb-3 block text-xs text-[#4a5a52]">Execution <select aria-label="Browser Workspace execution" value={session?.executionId || ''} onChange={e => setChosenExecution(e.target.value)} className="ml-2 max-w-full rounded-lg border border-[#e7e1d6] p-1">{candidates.map((s, i) => <option key={s.executionId} value={s.executionId}>Session {i + 1} · {s.page}</option>)}</select></label>}
    {toolbar}
    <div data-feed-preview {...inputHandlers} style={{ ...panelStyle, aspectRatio: String(frame?.width && frame?.height ? frame.width / frame.height : 16 / 9), maxWidth: live && frame ? `calc(min(40vh, 400px) * ${frame?.width && frame?.height ? frame.width / frame.height : 16 / 9})` : undefined, cursor: interactive ? 'crosshair' : 'default', touchAction: interactive ? 'none' : undefined }} className={`relative mx-auto w-full overflow-hidden rounded-2xl border bg-[#f6f7f5] motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 ${live && frame ? '' : 'max-h-40'}`}>
      {replay ? <Image src={replay.image} alt={`${name}'s earlier browser viewport`} fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="pointer-events-none object-contain" /> : live && frame ? <Image src={frame.image} alt={`${name}'s current redacted browser viewport`} fill unoptimized sizes="(max-width: 768px) 100vw, 900px" className="pointer-events-none object-contain" onLoad={() => signal({ type: 'rendered' })} onError={() => { setFrame(null); signal({ type: 'stage', stage: 'delivery_failed', message: 'The screenshot could not be displayed.' }); setNotice('The visual frame could not be displayed.'); }} /> : <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">{!session || ['completed','stopped','failed','paused','waiting_for_user'].includes(presence) ? <Monitor className="mb-2 h-7 w-7 text-[#8a948d]" /> : <Loader2 className="mb-2 h-6 w-6 animate-spin" style={{ color: accent }} />}<p className="text-sm font-semibold text-[#14362a]">{emptyCopy}</p><p className="mt-1 max-w-sm text-xs leading-relaxed text-[#4a5a52]">{team && !team.available ? `${name} is not available yet.` : !session ? `${name} has no active browser or supported application session. Text activity stays below.` : view.message ? view.message : lastActionLabel ? 'The next screenshot appears right after this action settles. Private content stays hidden.' : session.adapter==='headless' ? 'Connecting to this isolated browser. Protected content is excluded; no substitute preview is shown.' : 'A screenshot is captured at the start and after each agent action. Private content stays hidden; the last screenshot remains while the agent thinks.'}</p></div>}
      {!replay && live && view.stale && <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center gap-1.5 bg-gradient-to-t from-[#14362a]/70 to-transparent px-3 pb-2 pt-6 text-[10px] font-semibold text-white"><Loader2 className="h-3 w-3 animate-spin" />{view.stage === 'capture_failed' || view.stage === 'delivery_failed' ? 'May be stale — the newest capture failed; showing the last good screenshot' : 'May be stale — updating'}</span>}
      {!replay && outside && <span className="pointer-events-none absolute left-3 top-3 z-10 inline-flex max-w-[70%] items-center gap-1.5 truncate rounded-full bg-[#14362a]/85 px-2.5 py-1 text-[10px] font-semibold text-white"><Globe className="h-3 w-3 shrink-0" />{outside.tool === 'web_search' ? 'Searching the web' : 'Outside the app'}{outside.destination ? ` · ${outside.destination}` : ''}</span>}
      {!replay&&live&&transport==='connected'&&cursor&&(!currentAction || currentAction.page===frame?.url)&&<SnapshotPointer cursor={cursor} width={frame?.width||1280} height={frame?.height||800} color={accent} action={currentAction}/>}
      <span data-feed-badge className={`absolute right-3 top-3 z-10 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide motion-safe:transition-colors motion-safe:duration-200 ${BADGE_CLASS[badge.tone]}`}>{replay ? `STEP ${shown! + 1} OF ${frames.length}` : badge.text}</span>
    </div>
    {evidence}
    {session && connection?.session.executionId === session.executionId && connection.session.adapter === 'headless' && <ResearchSources evidence={connection.research} executionId={session.executionId} agentId={copilotId} />}
    {strip}
    {!session&&team?.available&&<RemoteBrowserLauncher agents={[{id:copilotId,name}]} manual/>}
    <div data-feed-presence data-presence={presence} className="mt-4 flex items-start gap-3 rounded-xl border px-3 py-2.5 motion-safe:transition-[background-color,border-color] motion-safe:duration-200" style={{ backgroundColor: tone === 'agent' ? accentTint : tone === 'user' ? '#e3f4ea' : tone === 'neutral' ? '#f2f6f2' : '#fbf3ee', borderColor: `${toneColor}55` }} aria-live="polite">
      {avatar(30)}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold leading-snug text-[#14362a]">{PRESENCE_LABEL[presence](name)}{team && <span className="text-[10px] font-semibold uppercase tracking-wide text-[#4a5a52]">{team.role}</span>}</p>
        {session && !['completed','stopped'].includes(presence) && activityLabel && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#14362a]">{outside && <Globe className="h-3 w-3 shrink-0" style={{ color: accent }} />}<span className="truncate">{presence === 'user_controlling' ? 'The agent is paused and will resume 15 seconds after you stop.' : activityLabel}{outside?.destination ? ` · ${outside.destination}` : ''}</span></p>}
        {dialogue && <p className="mt-1 text-xs italic leading-relaxed text-[#4a5a52]">“{dialogue}”</p>}
      </div>
      <span className="shrink-0 rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-[#4a5a52]">{active ? 'Now' : 'Idle'}</span>
    </div>
    <ol data-feed-timeline className="mt-4 space-y-0" aria-label="Execution timeline">{events.map((event, i) => {
      const current = active && i === events.length - 1;
      const failed = ['failed', 'errored', 'stopped'].includes(event.status);
      const label = duration(event.durationMs);
      return <li key={event.id} data-external={event.external || undefined} className="relative flex gap-3 pb-4 last:pb-0">{i < events.length - 1 && <span className="absolute left-[9px] top-5 h-[calc(100%-1rem)] w-px bg-[#dce5dc]" />}<span className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${failed ? 'bg-[#fbf3ee] text-[#a35a3b]' : current ? 'border-2 bg-white' : 'text-white'}`} style={failed ? undefined : current ? { borderColor: accent, color: accent } : { backgroundColor: event.actor === 'user' ? '#23864f' : accent }}>{failed ? <AlertCircle className="h-3.5 w-3.5" /> : event.external ? <Globe className="h-3 w-3" /> : current ? <Circle className="h-2 w-2 fill-current" /> : <Check className="h-3 w-3" />}</span><div className="min-w-0 flex-1"><p className={`flex flex-wrap items-center gap-x-1.5 text-xs leading-5 ${current ? 'font-semibold text-[#14362a]' : 'text-[#4a5a52]'}`}>{event.actor === 'user' && <span className="rounded bg-[#e3f4ea] px-1 text-[9px] font-bold uppercase text-[#14362a]">You</span>}{event.actor === 'system' && <span className="rounded bg-[#f2f6f2] px-1 text-[9px] font-bold uppercase text-[#4a5a52]">System</span>}<span className="truncate">{event.label}</span>{label && <span className="text-[10px] text-[#6b756e]">{label}</span>}</p>{event.external && <p className="truncate text-[10.5px] text-[#6b756e]">{event.tool === 'web_search' ? 'Web search' : 'Outside the app'}{event.destination ? ` · ${event.destination}` : ''}</p>}</div><time className="shrink-0 text-[10px] leading-5 text-[#6b756e]" dateTime={event.at}>{relative(event.at, now)}</time></li>;
    })}</ol>
    {!events.length && <p className="mt-3 text-xs text-[#6b756e]">Verified execution events will appear here. No steps have been invented.</p>}
    {connection?.approval && <div role="alert" className="mt-4 rounded-xl border border-[#e7e1d6] bg-[#fbf3ee] p-3 text-xs text-[#14362a]"><p className="font-semibold">Approval needed</p><p className="mt-1 break-words">{connection.approval.label}</p><p className="mt-1 break-all">On {connection.approval.destination}</p><p className="mt-2">A click or submission can change this website or send information. Approve only if this exact action matches your request. Completed changes are not automatically undone.</p><div className="mt-3 flex gap-3"><button disabled={!!pending || connection.approval.expiresAt<now} onClick={()=>void approve('approve')} className="rounded-full bg-[#23864f] px-3 py-2 font-semibold text-white disabled:opacity-40">Approve this action</button><button disabled={!!pending} onClick={()=>void approve('reject')} className="rounded-full border px-3 py-2">Decline</button></div></div>}
    {connection?.result && <p role="status" className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[#4a5a52]">{connection.result}</p>}
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4a5a52]"><span>{interactive ? 'You are in control · A running agent resumes after 15 seconds of inactivity. Keep paused cancels this. Form fields stay masked; submissions still need approval.' : session?.adapter==='headless' ? 'Still screenshots update after browser actions or page changes. No video stream.' : 'Signed-in app screenshots · No video stream.'}</span>{live && frame && <time dateTime={new Date(frame.at).toISOString()}>Updated {relative(new Date(frame.at).toISOString(), now)}</time>}</div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" disabled={!active || !!pending || state==='waiting_for_approval' || state==='waiting_for_user'} onClick={() => void control(state === 'paused' ? 'resume' : 'pause')} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#e7e1d6] px-3 text-xs font-semibold text-[#14362a] disabled:opacity-40">{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : state === 'paused' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}{state === 'paused' ? 'Resume' : 'Pause'}</button>
      <button type="button" disabled={!canClose || !!pending} onClick={() => setStopConfirm(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#e7e1d6] px-3 text-xs font-semibold text-[#a35a3b] disabled:opacity-40"><Square className="h-3.5 w-3.5" />Stop task</button>
      {takeoverButton(false)}
      {interactive && <button type="button" onClick={() => void control('pause')} className="text-xs font-semibold text-[#14362a]">Keep paused</button>}
      <button type="button" onClick={() => void fullscreen()} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#14362a] hover:bg-[#f2f6f2]"><Expand className="h-3.5 w-3.5" />Expand</button>
    </div>
    {stopConfirm && <div role="alert" className="mt-3 rounded-xl bg-[#fbf3ee] p-3 text-xs text-[#a35a3b]">Stop {name}&apos;s selected task? This does not undo completed actions.<div className="mt-2 flex gap-3"><button className="font-semibold underline" onClick={() => { setStopConfirm(false); void control('stop'); }}>Stop this task</button><button onClick={() => setStopConfirm(false)}>Keep running</button></div></div>}
    {notice && <p role="status" className="mt-3 text-xs leading-relaxed text-[#a35a3b]">{notice}</p>}
    <p className="mt-4 text-[11px] text-[#6b756e]">Closing or switching this view never stops a task. Frames are not saved. Separate browsers have isolated cookies and page state. In-app execution tabs share your signed-in app account. Server restarts end isolated sessions; they are never automatically replayed.</p>
  </section>;
}
