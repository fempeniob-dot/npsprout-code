'use client';
// Rigged 3D clay mascot. Renders through the shared CharacterStage (one WebGL
// context for the whole page) and falls back to the flat PNG portrait when
// WebGL is unavailable. The pure controller decides every pose; this component
// only feeds it inputs (mood, taps, holds, cursor position, quiet/reduced).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { AiAgent } from '@/lib/ai-team/agents';
import { characterProfile } from '@/lib/ai-team/character/profiles';
import type { Mood, Reaction, ReactionOptions } from '@/lib/ai-team/character/controller';
import { characterStage, type StageHandle } from '@/lib/ai-team/character/stage';
import { HOLD_DURATION } from '@/lib/ai-team/workspace-layout';
import { AgentAvatar } from './primitives';
import { useCharacterReducedMotion } from '@/hooks/use-character-reduced-motion';

export type AgentCharacterHandle = { react(reaction: Reaction, options?: ReactionOptions): void };

type Props = {
  agent: AiAgent;
  size?: number;
  mood?: Mood;
  quiet?: boolean;
  reduced?: boolean;
  /** True while the member is holding the bubble (anticipation crouch + ring). */
  holding?: boolean;
  /** Flips true the instant a hold completes; the character jumps. */
  fired?: boolean;
  /** True while this character is delivering a banter line. */
  speaking?: boolean;
  /** Follow the cursor with eyes and head when it is nearby. */
  gaze?: boolean;
  dim?: boolean;
  className?: string;
  onModeChange?: (mode: 'rig' | 'image') => void;
};

/* One pointer listener shared by every character on the page. */
type GazeTarget = { el: HTMLElement; size: number; handle: StageHandle };
const gazeTargets = new Set<GazeTarget>();
let gazeBound = false;
let gazeFrame = 0;
let lastPointer: { x: number; y: number } | null = null;
function publishGaze() {
  gazeFrame = 0;
  for (const target of gazeTargets) {
    if (!lastPointer) { target.handle.controller.setPointer(null); continue; }
    const rect = target.el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const dx = lastPointer.x - cx, dy = lastPointer.y - cy;
    const radius = target.size * 5;
    const distance = Math.hypot(dx, dy);
    if (distance > radius || rect.width === 0) { target.handle.controller.setPointer(null); continue; }
    const near = 1 - distance / radius;
    target.handle.controller.setPointer({ x: Math.max(-1, Math.min(1, dx / (target.size * 1.6))), y: Math.max(-1, Math.min(1, -dy / (target.size * 1.6))), strength: 0.3 + 0.7 * near });
  }
}
function bindGaze() {
  if (gazeBound || typeof window === 'undefined') return;
  gazeBound = true;
  const move = (event: PointerEvent) => { lastPointer = { x: event.clientX, y: event.clientY }; if (!gazeFrame) gazeFrame = requestAnimationFrame(publishGaze); };
  const leave = () => { lastPointer = null; if (!gazeFrame) gazeFrame = requestAnimationFrame(publishGaze); };
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', move, { passive: true });
  document.addEventListener('pointerleave', leave);
  window.addEventListener('blur', leave);
}

const AgentCharacter = forwardRef<AgentCharacterHandle, Props>(function AgentCharacter({ agent, size = 58, mood = 'ready', quiet = false, reduced: forcedReduced = false, holding = false, fired = false, speaking = false, gaze = true, dim = false, className = '', onModeChange }, ref) {
  const reduced = useCharacterReducedMotion(forcedReduced);
  const host = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<StageHandle | null>(null);
  const [fallback, setFallback] = useState(false);
  const moodRef = useRef(mood); moodRef.current = mood;
  const effectiveMood: Mood = agent.standby ? 'standby' : mood;

  useImperativeHandle(ref, () => ({ react: (reaction, options) => handle.current?.controller.react(reaction, options) }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = characterStage();
    if (!canvas || !stage) { setFallback(true); onModeChange?.('image'); return; }
    const mounted = stage.mount(canvas, characterProfile(agent.id), { size, reduced, quiet });
    if (!mounted) { setFallback(true); onModeChange?.('image'); return; }
    handle.current = mounted;
    mounted.controller.setMood(agent.standby ? 'standby' : moodRef.current);
    onModeChange?.('rig');
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(entries => { for (const e of entries) mounted.setVisible(e.isIntersecting); }, { threshold: 0 }) : null;
    if (host.current) observer?.observe(host.current);
    return () => { observer?.disconnect(); mounted.dispose(); if (handle.current === mounted) handle.current = null; };
    // Rebuild only when the character identity changes; everything else is pushed imperatively.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.id]);

  useEffect(() => { handle.current?.setSize(size); }, [size]);
  useEffect(() => { handle.current?.setReducedMotion(reduced); }, [reduced]);
  useEffect(() => { handle.current?.controller.setQuiet(quiet); }, [quiet]);
  useEffect(() => { handle.current?.controller.setMood(effectiveMood); }, [effectiveMood]);
  useEffect(() => { if (speaking) handle.current?.controller.react('speak'); }, [speaking]);
  useEffect(() => { if (fired) handle.current?.controller.react('hold-fire'); }, [fired]);
  useEffect(() => {
    const controller = handle.current?.controller;
    if (!controller) return;
    if (!holding) { if (!fired) controller.react('hold-cancel'); return; }
    controller.react('hold-start');
    const started = performance.now();
    let frame = 0;
    const step = () => { controller.setHold(Math.min(1, (performance.now() - started) / HOLD_DURATION)); frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding]);
  useEffect(() => {
    const el = host.current, h = handle.current;
    if (!gaze || !el || !h || fallback || agent.standby) return;
    bindGaze();
    const target: GazeTarget = { el, size, handle: h };
    gazeTargets.add(target);
    return () => { gazeTargets.delete(target); h.controller.setPointer(null); };
  }, [gaze, size, fallback, agent.standby]);

  return <span ref={host} role="img" aria-label={`${agent.name}, ${agent.role}`} className={`relative inline-flex shrink-0 select-none ${className}`} style={{ width: size, height: size, opacity: dim && !agent.standby ? 0.55 : 1 }} data-agent-character={agent.id} data-character-mode={fallback ? 'image' : 'rig'}>
    {fallback ? <AgentAvatar agent={agent} size={size} frameless /> : <canvas ref={canvasRef} width={size} height={size} aria-hidden className="pointer-events-none block h-full w-full" />}
  </span>;
});

export default AgentCharacter;
