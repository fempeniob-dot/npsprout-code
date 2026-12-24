'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { useCharacterReducedMotion } from '@/hooks/use-character-reduced-motion';
import { Headset, Pause, AlertCircle } from 'lucide-react';
import { AI_AGENTS, STATUS_LABEL, STATUS_STYLE, type AiAgent, type AiAgentStatus } from '@/lib/ai-team/agents';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';
import { bubbleStatus } from '@/lib/ai-team/bubble-presence';
import { BUBBLE_STEP, clamp, floatingChatLayout, nextGatherStyle, RAIL_SPRING, type GatherStyle } from '@/lib/ai-team/bubble-motion';
import { useChatPresence } from '@/lib/ai-team/chat-presence';
import { blocksBanter } from '@/lib/ai-team/banter';
import { usePathname } from 'next/navigation';
import { useTeamBanter } from './use-team-banter';
import { MascotBanter } from './mascot-banter';
import { useAiTeam } from './primitives';
import AgentCharacter, { type AgentCharacterHandle } from './agent-character';
import { characterMood } from '@/lib/ai-team/character/mood';
import type { Mood } from '@/lib/ai-team/character/controller';
import { useAgentJobs } from './interface-control';
import { useRailPosition } from './use-rail-position';
import { useAvatarHold } from './use-avatar-hold';
import { MASCOT_CLICK_DELAY, useMascotActivation } from './use-mascot-activation';
import styles from './agent-rail.module.css';
import { useMascotDrag } from './mascot-drag';

type Props = { userId: string; selected: AiAgent['id']; open: boolean; sessions: FeedSession[]; unread: number; onSelect: (id: AiAgent['id']) => void; onSupport: () => void };
type Gather = { style: GatherStyle; cycle: number };

/* ── Persisted agent order (manual only) ── */
const ORDER_KEY = (uid: string) => `np:agent-order:${uid}`;
const DEFAULT_ORDER = AI_AGENTS.map(a => a.id);
function loadOrder(userId: string): string[] {
  try {
    const raw = localStorage.getItem(ORDER_KEY(userId));
    if (!raw) return DEFAULT_ORDER;
    const parsed = JSON.parse(raw) as string[];
    // Validate: must include all agent ids exactly once
    if (!Array.isArray(parsed)) return DEFAULT_ORDER;
    const kept = [...new Set(parsed.filter(id => DEFAULT_ORDER.includes(id as AiAgent['id'])))];
    return [...kept, ...DEFAULT_ORDER.filter(id => !kept.includes(id))];
  } catch { return DEFAULT_ORDER; }
}

// Separate transform layers: navigation → drag lift → gathering → hover → status.
// Interrupting any flourish must never restart/reposition the navigation spring.
function GatherPuppet({ children, gather, collapsed, layer, inward, dragging, reduced }: { children: ReactNode; gather: Gather | null; collapsed: boolean; layer: number; inward: number; dragging: boolean; reduced: boolean }) {
  const controls = useAnimationControls();
  const playedCycle = useRef<number | null>(null);
  useEffect(() => {
    controls.stop();
    const neutral = { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 };
    if (!gather || !collapsed || dragging || reduced || playedCycle.current === gather.cycle) {
      void controls.start({ ...neutral, transition: reduced ? { duration: 0 } : RAIL_SPRING });
      return;
    }
    playedCycle.current = gather.cycle;
    const transition = { duration: 0.52, delay: 0.36 + layer * 0.025, ease: 'easeInOut' as const };
    switch (gather.style) {
      case 'huddle':
        void controls.start({ x: [null, inward * 2, -inward, 0], y: [null, -4, 1.5, 0], rotate: [null, inward * 3, -inward, 0], scaleX: [null, 1.04, 0.99, 1], scaleY: [null, 0.96, 1.02, 1], transition });
        break;
      case 'jelly':
        void controls.start({ x: 0, y: 0, rotate: [null, inward * 2, -inward, 0], scaleX: [null, 1.075, 0.965, 1.015, 1], scaleY: [null, 0.93, 1.045, 0.985, 1], transition: { ...transition, duration: 0.65 } });
        break;
      case 'shiver':
        void controls.start({ x: [null, -3.5, 3.5, -2, 1, 0], y: 0, rotate: [null, -3, 3, -1.5, 0.5, 0], scaleX: 1, scaleY: 1, transition: { ...transition, duration: 0.48 } });
        break;
      case 'peek':
        void controls.start({ x: [null, inward * (layer ? 10 + layer * 3 : 0), 0], y: [null, layer ? -3 : -1, 0], rotate: [null, inward * (layer ? 8 : -3), 0], scaleX: 1, scaleY: 1, transition: { ...transition, duration: 0.55, delay: 0.45 + layer * 0.11 } });
        break;
    }
    return () => controls.stop();
  }, [gather, collapsed, layer, inward, dragging, reduced, controls]);
  return <motion.span className={styles.puppet} animate={controls}>{children}</motion.span>;
}

function BubbleFace({ agent, status, mood, selected, teamWorking, reduced, quiet, speaking, scene, holding, fired, characterRef }: { agent: AiAgent; status: AiAgentStatus; mood: Mood; selected: boolean; teamWorking: boolean; reduced: boolean; quiet: boolean; speaking: boolean; scene?: string; holding: boolean; fired: boolean; characterRef: (handle: AgentCharacterHandle | null) => void }) {
  const previous = useRef(status);
  const [rigged, setRigged] = useState(false);
  const onMode = useCallback((mode: 'rig' | 'image') => setRigged(mode === 'rig'), []);
  const controls = useAnimationControls();
  const still = reduced || quiet;
  useEffect(() => {
    const started = status === 'working' && previous.current !== 'working';
    previous.current = status;
    controls.stop();
    if (started && !still && !rigged) {
      void controls.start({ y: [null, -5, 1, 0], scaleX: [null, 0.98, 1.04, 1], scaleY: [null, 1.03, 0.97, 1], transition: { duration: 0.55, ease: 'easeInOut' } });
    } else {
      void controls.start({ y: 0, scaleX: 1, scaleY: 1, transition: still ? { duration: 0 } : RAIL_SPRING });
    }
    return () => controls.stop();
  }, [status, still, rigged, controls]);
  return <motion.span animate={controls} data-bubble-status={status} className={`${styles.face} ${selected ? styles.selected : ''}`} style={{ '--agent-ink': agent.ink } as React.CSSProperties}>
    <motion.span className={styles.hoverLift} variants={{ hover: { y: still ? 0 : -2, scale: still ? 1 : 1.025 }, rest: { y: 0, scale: 1 } }} transition={RAIL_SPRING}>
      <span className={styles.character} data-character={agent.id} data-speaking={speaking || undefined} data-scene={scene} data-rigged={rigged || undefined}>
        <span className={styles.mascot}><AgentCharacter ref={characterRef} agent={agent} size={58} mood={mood} quiet={quiet} reduced={reduced} holding={holding} fired={fired} speaking={speaking} dim={!agent.available} onModeChange={onMode} /></span>
        {agent.standby && !speaking && <span className={styles.sleepMarks} aria-hidden>z<span>z</span></span>}
        {speaking && agent.id === 'revi' && <span className={styles.scorecard} aria-hidden>10/10</span>}
      </span>
    </motion.span>
    <AnimatePresence>
      {(status === 'working' || teamWorking) && <motion.span key="orbit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : 0.2 }} className={styles.orbitFrame} aria-hidden data-team-working={teamWorking || undefined}><span className={styles.orbit}><span /></span></motion.span>}
    </AnimatePresence>
    <span className={styles.dot} style={{ background: STATUS_STYLE[status].dot }} aria-hidden>
      {status === 'paused' ? <Pause size={9} /> : status === 'needs_approval' ? <AlertCircle size={10} /> : null}
    </span>
  </motion.span>;
}

export default function AgentRail({ userId, selected, open, sessions, unread, onSelect, onSupport }: Props) {
  const reduced = useCharacterReducedMotion();
  const hintId = useId();
  const [collapsed, setCollapsed] = useState(true);
  const [ready, setReady] = useState(false);
  const [gather, setGather] = useState<Gather | null>(null);
  const lastGather = useRef<GatherStyle | null>(null);
  const cycle = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { jobs } = useAgentJobs();
  const { state: teamState, statusOf: storedStatus, refresh } = useAiTeam(true, 15000);
  const pathname = usePathname();
  const mascotDrag = useMascotDrag();
  const [characterTap, setCharacterTap] = useState<'ava' | 'desi' | null>(null);
  const chatBusy = useChatPresence(userId);
  const activation = useMascotActivation(id => { changeCollapsed(false); openAgent(id); }, () => changeCollapsed(true));
  useEffect(() => activation.cancel(), [pathname, userId, activation.cancel]);
  const storageKey = `np:agent-rail-collapsed:${userId}`;
  const statuses = Object.fromEntries(AI_AGENTS.map(a => [a.id, bubbleStatus(a, storedStatus(a.id), jobs, sessions, chatBusy(a.id))])) as Record<AiAgent['id'], AiAgentStatus>;
  const moods = Object.fromEntries(AI_AGENTS.map(a => [a.id, characterMood(a, storedStatus(a.id), jobs, sessions, chatBusy(a.id))])) as Record<AiAgent['id'], Mood>;
  const characters = useRef(new Map<AiAgent['id'], AgentCharacterHandle>());
  const characterRefs = useMemo(() => Object.fromEntries(AI_AGENTS.map(a => [a.id, (handle: AgentCharacterHandle | null) => { if (handle) characters.current.set(a.id, handle); else characters.current.delete(a.id); }])) as Record<AiAgent['id'], (handle: AgentCharacterHandle | null) => void>, []);
  const working = AI_AGENTS.filter(a => statuses[a.id] === 'working').length;
  const waiting = AI_AGENTS.filter(a => statuses[a.id] === 'needs_approval').length;
  // Sprout leads the dock; preserve the saved relative order of other teammates.
  const [agentOrder, setAgentOrder] = useState<string[]>(DEFAULT_ORDER);
  useEffect(() => { setAgentOrder(loadOrder(userId)); }, [userId]);
  // A dragged avatar is a separate ghost; teammates stay parked.
  const displayOrder = useMemo(() => ['sage', ...agentOrder.filter(id => id !== 'sage')], [agentOrder]);
  const ordered = useMemo(() => displayOrder.map(id => AI_AGENTS.find(a => a.id === id)!).filter(Boolean), [displayOrder]);
  const front = ordered[0];
  const banter = useTeamBanter(userId, blocksBanter({ loaded: !!teamState, approvals: teamState?.approvals || 0, statuses: Object.values(statuses), jobs, sessions, pathname: pathname || '', chatOpen: open, selected }));
  useEffect(() => {
    if (!characterTap || selected !== characterTap) return;
    banter.play(characterTap === 'ava' ? 'ava-tap' : 'desi-leads');
    setCharacterTap(null);
  }, [characterTap, selected, banter.play]);
  const decorativeReduced = reduced || banter.muted;
  const footerHeight = 36 + (working || waiting ? 23 : 0) + (unread > 0 ? 36 : 0);
  const position = useRailPosition(userId, collapsed, open, AI_AGENTS.length, footerHeight, reduced, true);
  // Show the full team unless the actual viewport cannot fit it.
  const { layout } = position;
  const inward = position.edge === 'left' ? 1 : -1;
  const selectedIndex = displayOrder.indexOf(selected);
  useEffect(() => {
    const host = position.root.current?.closest<HTMLElement>('[data-concierge-widget]');
    const list = listRef.current;
    if (!host || !position.ready) return;
    const publish = () => {
      const row = collapsed ? 0 : layout.upward ? AI_AGENTS.length - 1 - selectedIndex : selectedIndex;
      const bubbleY = position.y.get() + clamp(row * BUBBLE_STEP + 38 - (list?.scrollTop || 0), 28, layout.height - 28);
      const panel = floatingChatLayout(position.x.get(), bubbleY, position.bounds);
      for (const key of ['left', 'top', 'width', 'height'] as const) host.style.setProperty(`--np-chat-${key}`, `${panel[key]}px`);
      host.dataset.chatSide = panel.side;
      host.style.setProperty('--np-chat-connector-left', `${panel.side === 'right' ? panel.left - 20 : panel.left + panel.width}px`);
      host.style.setProperty('--np-chat-connector-top', `${clamp(bubbleY, panel.top + 28, panel.top + panel.height - 28) - 10}px`);
      host.dataset.chatConnector = !collapsed && bubbleY >= panel.top && bubbleY <= panel.top + panel.height ? 'true' : 'false';
    };
    publish();
    const offX = position.x.on('change', publish), offY = position.y.on('change', publish);
    list?.addEventListener('scroll', publish, { passive: true });
    return () => {
      offX(); offY(); list?.removeEventListener('scroll', publish);
      for (const key of ['left', 'top', 'width', 'height', 'connector-left', 'connector-top']) host.style.removeProperty(`--np-chat-${key}`);
      delete host.dataset.chatSide; delete host.dataset.chatConnector;
    };
  }, [position.x, position.y, position.root, position.bounds, position.ready, selectedIndex, collapsed, layout.upward, layout.height]);

  useEffect(() => {
    try { const value = localStorage.getItem(storageKey); setCollapsed(value === null ? matchMedia('(max-width: 767px)').matches : value === 'true'); } catch { /* usable without storage */ }
    setReady(true);
    return () => { activation.cancel(); };
  }, [storageKey]);
  useEffect(() => { if (ready) { try { localStorage.setItem(storageKey, String(collapsed)); } catch { /* optional preference */ } } }, [collapsed, ready, storageKey]);
  useEffect(() => {
    const update = () => void refresh();
    window.addEventListener('np:team-conversation-updated', update);
    window.addEventListener('np:browser-activity', update);
    return () => { window.removeEventListener('np:team-conversation-updated', update); window.removeEventListener('np:browser-activity', update); };
  }, [refresh]);
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = layout.scrollable && layout.upward ? layout.fullHeight : 0;
  }, [collapsed, layout.scrollable, layout.upward, layout.fullHeight]);
  function clearPending() {
    activation.cancel();
  }
  function changeCollapsed(next: boolean, withBanter = true) {
    clearPending();
    if (next === collapsed) return;
    if (next) {
      const style = nextGatherStyle(lastGather.current, Math.random());
      lastGather.current = style;
      setGather({ style, cycle: ++cycle.current });
    } else setGather(null);
    setCollapsed(next);
    if (withBanter) banter.play(next ? 'stack' : 'welcome');
  }
  useEffect(() => {
    const huddle = () => { hold.cancel(); changeCollapsed(true); };
    window.addEventListener('np:huddle-team', huddle);
    return () => window.removeEventListener('np:huddle-team', huddle);
  });
  useEffect(() => {
    if (open) changeCollapsed(false, false);
    // Reveal teammates when opening chat. A deliberate double-click can still huddle them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  function openAgent(id: AiAgent['id']) {
    clearPending();
    if (id === 'ava' || id === 'desi') setCharacterTap(id);
    onSelect(id);
  }
  const hold = useAvatarHold(openAgent);
  const lastJoined = useRef<AiAgent['id'] | null>(null);
  useEffect(() => {
    // A newly opened teammate lands softly; the others glance over, staggered. Never on first paint.
    if (!open) { lastJoined.current = null; return; }
    if (lastJoined.current === selected) return;
    const first = lastJoined.current === null;
    lastJoined.current = selected;
    if (first || reduced) return;
    characters.current.get(selected)?.react('join');
    const targetRow = displayOrder.indexOf(selected);
    let i = 0;
    for (const id of displayOrder) {
      if (id === selected) continue;
      const row = displayOrder.indexOf(id);
      const above = layout.upward ? row > targetRow : row < targetRow;
      characters.current.get(id as AiAgent['id'])?.react('glance', { toward: { x: 0, y: above ? -1 : 1 }, delay: 0.18 + i++ * 0.07 });
    }
  }, [selected, open, reduced, displayOrder, layout.upward]);
  const tapCharacter = (id: AiAgent['id']) => { if (!reduced) characters.current.get(id)?.react('tap'); };
  function activate(id: AiAgent['id'], detail: number) {
    if (detail !== 0 && mascotDrag.consumeClick()) { hold.suppress.current = false; clearPending(); return; }
    if (detail !== 0 && hold.suppress.current) { hold.suppress.current = false; clearPending(); return; }
    if (position.suppressClick.current && detail !== 0) { position.suppressClick.current = false; clearPending(); return; }
    tapCharacter(id);
    activation.click(id, detail);
  }
  const transition = reduced ? { duration: 0 } : RAIL_SPRING;

  return <motion.nav ref={position.root} data-agent-rail data-quiet-team={banter.quiet} data-decorative-muted={banter.muted} data-banter-active={!!banter.line} data-collapsed={collapsed} data-chat-open={open} data-edge={position.edge} data-dragging={position.dragging || undefined} data-gather={collapsed ? gather?.style : undefined}
    className={styles.rail} aria-label="AI team bubbles" style={{ x: position.x, y: position.y, visibility: ready && position.ready ? 'visible' : 'hidden' }}>
    <span id={hintId} className={styles.srOnly}>Drag one mascot into the workspace to open their chat. Other teammates stay in place. Single click opens after a brief pause; press Enter to open immediately. Double-click any mascot to huddle the team. Hold for 1.2 seconds to add. Escape cancels a drag or stacks the team.</span>
    <motion.div data-mascot-drop="dock" ref={listRef} aria-label="Teammates — scroll up or down" tabIndex={layout.scrollable ? 0 : -1} className={`${styles.list} ${!collapsed ? styles.expanded : ''} ${layout.scrollable ? styles.scrollable : ''}`} initial={false} animate={{ height: layout.height }} transition={transition}>
      <div className={styles.content} style={{ height: collapsed ? 74 : layout.fullHeight }}>
        {ordered.map(agent => {
          const layer = ordered.indexOf(agent);
          const behind = collapsed && layer > 0;
          const row = layout.upward ? AI_AGENTS.length - 1 - layer : layer;
          const delay = reduced || layer === 0 ? 0 : (collapsed ? (AI_AGENTS.length - 1 - layer) * 0.028 : layer * 0.035) + (collapsed && statuses[agent.id] === 'working' ? 0.06 : 0);
          return <motion.div key={agent.id} className={styles.slot}
            initial={false} animate={{ y: collapsed ? 10 - layer * 3 : row * BUBBLE_STEP + 10, x: collapsed ? layer * inward * (position.dragging ? 4 : 2) : 0, scale: collapsed ? 1 - layer * 0.035 : 1, rotate: collapsed && position.dragging ? inward * layer * 2 : 0 }}
            transition={{ ...transition, delay: position.dragging ? 0 : delay }} style={{ zIndex: AI_AGENTS.length - layer }}>
            <motion.button type="button" data-agent-bubble={agent.id} data-mascot-source={mascotDrag.active?.id === agent.id && mascotDrag.active.origin === 'dock' || undefined}
            aria-label={collapsed && !behind ? `Expand ${AI_AGENTS.length} agents; ${front.name} selected. ${working} working, ${waiting} need approval.` : `${agent.name} — ${agent.role} — ${STATUS_LABEL[statuses[agent.id]]}`}
            aria-describedby={!behind ? hintId : undefined}
            aria-pressed={!collapsed && selected === agent.id && open}
            aria-hidden={behind || undefined} tabIndex={behind ? -1 : 0}
            title={collapsed ? 'Click to expand and open Sprout · double-click to huddle · drag to open immediately' : `${agent.name} · ${agent.role} · ${STATUS_LABEL[statuses[agent.id]]}\nDrag this teammate into the workspace · click to open · double-click to huddle · hold 1.2s to add`}
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              banter.dismiss();
              activation.press(agent.id);
              mascotDrag.begin(event, agent.id, 'dock', () => { hold.cancel(); clearPending(); setGather(null); });
              if (!collapsed) hold.start(agent.id);
            }}
            onPointerUp={() => hold.release(!!mascotDrag.active)}
            onPointerCancel={() => { hold.cancel(); clearPending(); }}
            onContextMenu={event => event.preventDefault()}
            onClick={event => activate(agent.id, event.detail)}
            onDoubleClick={event => { event.preventDefault(); hold.cancel(); if (!mascotDrag.active && !position.dragging) activation.double(); }}
            onKeyDown={event => {
              if (['ArrowUp', 'ArrowDown'].includes(event.key) && !collapsed) { event.preventDefault(); const next = (layer + (event.key === 'ArrowUp' ? ordered.length - 1 : 1)) % ordered.length; listRef.current?.querySelector<HTMLButtonElement>(`[data-agent-bubble="${ordered[next].id}"]`)?.focus(); }
              if (event.key === 'Escape') { event.preventDefault(); hold.cancel(); banter.dismiss(); changeCollapsed(true, false); }
            }}
            className={`${styles.bubble} ${behind ? styles.behind : ''}`}
            initial={false} whileHover={position.dragging ? 'rest' : 'hover'}
            >
            {activation.pendingId === agent.id && <span data-mascot-pending={agent.id} className={styles.clickPending} style={{ '--click-delay': `${MASCOT_CLICK_DELAY}ms` } as React.CSSProperties} aria-hidden><span /></span>}
            {hold.holding === agent.id && <svg className={styles.holdRing} viewBox="0 0 68 68" aria-label={`Adding ${agent.name}`}><circle cx="34" cy="34" r="31" className={styles.holdTrack} /><circle cx="34" cy="34" r="31" className={styles.holdProgress} /></svg>}
            {hold.added === agent.id && <span className={styles.added} role="status">Added</span>}
            <motion.span className={styles.lift} animate={{ scale: position.dragging && !reduced ? 1.045 : 1 }} transition={transition}>
              <GatherPuppet gather={gather} collapsed={collapsed} layer={layer} inward={inward} dragging={position.dragging} reduced={decorativeReduced}>
                <BubbleFace agent={agent} status={statuses[agent.id]} mood={moods[agent.id]} selected={selected === agent.id} teamWorking={collapsed && !behind && working > 0 && statuses[agent.id] !== 'working'} reduced={reduced} quiet={banter.quiet || banter.muted} speaking={banter.line?.speaker === agent.id} scene={banter.line?.scene} holding={hold.holding === agent.id} fired={hold.added === agent.id} characterRef={characterRefs[agent.id]} />
              </GatherPuppet>
            </motion.span>
            <motion.span className={styles.name} aria-hidden initial={false} animate={{ opacity: collapsed ? 0 : 1, y: collapsed ? -3 : 0 }} transition={{ duration: reduced ? 0 : 0.18, delay: collapsed || reduced ? 0 : 0.16 + layer * 0.035 }}>{agent.name}</motion.span>
            {!collapsed && <span className={styles.tooltip}>{agent.role}<br /><strong>{STATUS_LABEL[statuses[agent.id]]}</strong></span>}
            <AnimatePresence>
              {collapsed && !behind && <motion.span key="count" className={styles.count} aria-hidden initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={reduced ? { duration: 0 } : { ...RAIL_SPRING, delay: 0.22 }}>{AI_AGENTS.length}</motion.span>}
            </AnimatePresence>
          </motion.button>
          </motion.div>;
        })}
      </div>
    </motion.div>
    <motion.div className={styles.controls} initial={false} animate={{ y: layout.height + 4 }} transition={transition}>
      <button type="button" className={styles.quiet} onClick={banter.toggleQuiet} aria-pressed={banter.quiet} aria-label="Quiet team" title={banter.quiet ? 'Turn character dialogue and decorative motion on' : 'Silence character dialogue and decorative motion'}>Quiet team{banter.quiet ? ' ✓' : ''}</button>
      <AnimatePresence initial={false}>
        {(working > 0 || waiting > 0) && <motion.span key="activity" className={styles.activity} role="status" initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}>{waiting > 0 ? `${waiting} need you` : `${working} working`}</motion.span>}
        {unread > 0 && <motion.button key="support" onClick={onSupport} className={styles.support} aria-label={`${unread} unread teammate replies`} title="Open teammate replies" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}><Headset size={16} /><span>{unread > 9 ? '9+' : unread}</span></motion.button>}
      </AnimatePresence>
    </motion.div>
    {banter.line && !position.dragging && <MascotBanter key={banter.line.key} line={banter.line} root={position.root} x={position.x} y={position.y} collapsed={collapsed} onDismiss={banter.dismiss} />}
  </motion.nav>;
}
