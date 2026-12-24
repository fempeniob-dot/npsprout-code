'use client';

/**
 * Actor Preview — admin-only "view as" mode.
 *
 * Lets an admin step into the shoes of a different kind of user (an "actor")
 * without touching the database. Today there are three actors:
 *   - self:          the real account + plan (normal mode)
 *   - free_new_user: a brand-new Free member who sees EVERY first-time
 *                    experience again on EVERY page load.
 *   - advanced_user: a fully set-up Pro member (onboarding done, every tool
 *                    unlocked, no first-run replays).
 *
 * How it works (all reversible, no DB writes):
 *  1. Plan + onboarding override via NextAuth `session.update()`. The jwt
 *     callback merges `plan`/`onboardingStage` into the signed token only — it
 *     never writes the database — so the whole app (client AND server gating)
 *     treats the admin as a Free, not-yet-onboarded member until they exit.
 *  2. First-run replay. Every feature page shows its welcome / tour / celebration
 *     the first time, gated on a localStorage flag. While the actor is active we
 *     wipe all of those flags on each load, so the first-time experience plays
 *     every single time the app is opened.
 *  3. A persistent floating banner (always reachable, independent of role) shows
 *     which actor is active and lets the admin switch back.
 */

import {
  createContext, useContext, useCallback, useEffect, useRef, useState,
} from 'react';
import { useSession } from 'next-auth/react';
import { Eye, LogOut, Check, ChevronsUpDown, UserCog, GripVertical, ChevronUp, Minus } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { resetPreviewJourney } from '@/lib/journey';

export type ActorId = 'self' | 'free_new_user' | 'advanced_user';

export interface ActorDef {
  id: ActorId;
  label: string;
  description: string;
  /** Plan the app should behave as while this actor is active. */
  plan?: 'free' | 'starter' | 'pro';
  /** Onboarding stage to simulate (not_started = brand-new member). */
  onboardingStage?: string;
  /** Replay every feature's first-time experience on each load. */
  replayFirstRun?: boolean;
}

export const ACTORS: ActorDef[] = [
  {
    id: 'self',
    label: 'Myself',
    description: 'Your real account, plan and progress.',
  },
  {
    id: 'free_new_user',
    label: 'New Free User',
    description: 'A brand-new Free member. The full first-time experience replays on every page.',
    plan: 'free',
    // New members now land on Home and set up their practice through the
    // conversational interview, so the preview mirrors that instead of the
    // retired onboarding wizard.
    onboardingStage: 'completed',
    replayFirstRun: true,
  },
  {
    id: 'advanced_user',
    label: 'Pro User',
    description: 'A fully set-up Pro member with every tool unlocked. Your own progress stays untouched.',
    plan: 'pro',
    onboardingStage: 'completed',
  },
];

const LS_ACTOR = 'actor_preview';
const LS_RESTORE = 'actor_preview_restore';
// Set once the previewed new member finishes onboarding, so the preview stops
// forcing "not onboarded" (which bounced every page back to /onboarding).
const LS_ONBOARDED = 'actor_preview_onboarded';

export function getActorDef(id: ActorId): ActorDef {
  return ACTORS.find((a) => a.id === id) ?? ACTORS[0];
}

/** The preview actor saved in this browser ('self' when none or unknown). */
function storedActor(): ActorId {
  if (typeof window === 'undefined') return 'self';
  try {
    const v = localStorage.getItem(LS_ACTOR);
    return ACTORS.some((a) => a.id === v && a.id !== 'self') ? (v as ActorId) : 'self';
  } catch {
    return 'self';
  }
}

/** Called when onboarding finishes; only has an effect while previewing. */
export function markPreviewOnboarded() {
  try {
    if (localStorage.getItem(LS_ACTOR) === 'free_new_user') localStorage.setItem(LS_ONBOARDED, '1');
  } catch { /* ignore */ }
}

function previewOnboardingStage(def: ActorDef): string | undefined {
  try {
    if (localStorage.getItem(LS_ONBOARDED) === '1') return 'completed';
  } catch { /* ignore */ }
  return def.onboardingStage;
}

/**
 * Remove every "I've already seen this" flag so first-run UIs replay.
 * Robust to new keys: matches known names plus well-known patterns
 * (*_visited, *_dismissed, coach_tour_*_done, quick_win_*).
 */
export function resetFirstRunFlags() {
  if (typeof window === 'undefined') return;
  try {
    const exact = new Set([
      'first_run_complete',
      'first_session_dismissed',
      'spotlight_dismissed_date',
      'quick_wins_dismissed',
      'website_wizard_completed',
      'onboarding_bio_draft',
      'npmh_celebrated_wins',
      'npmh_celebrate_program',
      'npmh_teaser_cert_shown',
    ]);
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) keys.push(k);
    }
    for (const k of keys) {
      if (
        exact.has(k) ||
        k.endsWith('_visited') ||
        k.endsWith('_dismissed') ||
        k.startsWith('quick_win_') ||
        (k.startsWith('coach_tour_') && k.endsWith('_done'))
      ) {
        localStorage.removeItem(k);
      }
    }
    // Session-scoped "already viewed" flags.
    try { sessionStorage.removeItem('gs_viewed'); } catch { /* ignore */ }
  } catch { /* ignore */ }
}

interface ActorContextValue {
  actor: ActorId;
  isPreview: boolean;
  switching: boolean;
  setActor: (id: ActorId) => void;
}

const ActorContext = createContext<ActorContextValue>({
  actor: 'self',
  isPreview: false,
  switching: false,
  setActor: () => {},
});

export function useActor() {
  return useContext(ActorContext);
}

export function ActorProvider({ children }: { children: React.ReactNode }) {
  const { data: session, update } = useSession() || {};
  const [actor, setActorState] = useState<ActorId>('self');
  const [switching, setSwitching] = useState(false);

  // CRITICAL: wipe first-run flags during render (before child effects fire)
  // on the first mount, so feature pages replay their first-time UI this load.
  // A lazy state initializer runs exactly once per mount, during render.
  useState(() => {
    if (getActorDef(storedActor()).replayFirstRun) resetFirstRunFlags();
    return true;
  });

  // Actor state is applied after hydration so server and client markup match.
  useEffect(() => {
    const stored = storedActor();
    if (stored !== 'self') setActorState(stored);
  }, []);

  // Safety net: if the preview is active but the token drifted back to a paid
  // plan (e.g. a stale cookie), re-apply the override once the session loads.
  useEffect(() => {
    // Never fight an in-progress switch: while exiting, the plan is intentionally
    // being restored to the real value, and LS_ACTOR has already been cleared.
    if (switching) return;
    if (session?.user?.impersonation || actor === 'self' || storedActor() !== actor || !session?.user || !update) return;
    const def = getActorDef(actor);
    const wantStage = def.replayFirstRun ? previewOnboardingStage(def) : def.onboardingStage;
    const plan = (session.user as any)?.plan;
    const stage = (session.user as any)?.onboardingStage;
    if (plan !== def.plan || stage !== wantStage) {
      update({ plan: def.plan, onboardingStage: wantStage, previewActor: actor }).catch(() => {});
    }
  }, [actor, session, update, switching]);

  // Self-heal: an admin who is NOT previewing but whose session still says
  // "not onboarded" (e.g. an older exit that lost the saved real values) gets
  // their real plan/stage reloaded once, so the app stops bouncing to onboarding.
  const healedRef = useRef(false);
  useEffect(() => {
    if (healedRef.current || switching || !session?.user || !update) return;
    if (storedActor() !== 'self') return;
    const u = session.user as any;
    if (u?.role !== 'admin' || u?.onboardingStage !== 'not_started') return;
    healedRef.current = true;
    update({ restoreFromDb: true }).catch(() => {});
  }, [session, update, switching]);

  const setActor = useCallback((id: ActorId) => {
    if (switching || session?.user?.impersonation) return;
    const already = storedActor();
    setSwitching(true);

    (async () => {
      try {
        if (id !== 'self') {
          const def = getActorDef(id);
          // Capture the real plan/stage once, only when not already previewing.
          if (already === 'self') {
            const real = {
              plan: (session?.user as any)?.plan ?? 'pro',
              onboardingStage: (session?.user as any)?.onboardingStage ?? 'not_started',
            };
            localStorage.setItem(LS_RESTORE, JSON.stringify(real));
          }
          localStorage.setItem(LS_ACTOR, id);
          localStorage.removeItem(LS_ONBOARDED);
          if (def.replayFirstRun) {
            resetFirstRunFlags();
            // Brand-new member: setup ladder back to stage 1 (website not published).
            resetPreviewJourney();
          } else {
            // Set-up member: no simulated setup ladder.
            resetPreviewJourney(true);
          }
          await update?.({ plan: def.plan, onboardingStage: def.onboardingStage, previewActor: id });
          window.location.href = '/dashboard';
        } else {
          // Exit preview: reload the real plan/stage from the account itself.
          localStorage.removeItem(LS_ACTOR);
          localStorage.removeItem(LS_RESTORE);
          localStorage.removeItem(LS_ONBOARDED);
          resetPreviewJourney(true);
          await update?.({ restoreFromDb: true });
          window.location.href = '/dashboard';
        }
      } catch {
        setSwitching(false);
      }
    })();
  }, [switching, session, update]);

  return (
    <ActorContext.Provider value={{ actor: session?.user?.impersonation ? 'self' : actor, isPreview: !session?.user?.impersonation && actor !== 'self', switching, setActor }}>
      {children}
      <ActorBanner />
    </ActorContext.Provider>
  );
}

const LS_BANNER_POS = 'np_actor_banner_pos';
const LS_BANNER_COLLAPSED = 'np_actor_banner_collapsed';

/** Persistent, always-reachable control shown only while previewing.
 *  Draggable anywhere on screen and collapsible to a minimal pill so it
 *  never covers important content behind it. */
function ActorBanner() {
  const { actor, isPreview, switching, setActor } = useActor();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // pos = top-left corner in px; null = default anchor (bottom-center).
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      setCollapsed(localStorage.getItem(LS_BANNER_COLLAPSED) === '1');
      const raw = localStorage.getItem(LS_BANNER_POS);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p?.x === 'number' && typeof p?.y === 'number') setPos(p);
      }
    } catch {}
  }, []);

  // Keep the widget on-screen after viewport resizes.
  useEffect(() => {
    if (!pos) return;
    const clamp = () => {
      const el = nodeRef.current;
      const w = el?.offsetWidth ?? 220;
      const h = el?.offsetHeight ?? 48;
      setPos((p) => p && ({
        x: Math.min(Math.max(8, p.x), window.innerWidth - w - 8),
        y: Math.min(Math.max(8, p.y), window.innerHeight - h - 8),
      }));
    };
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, [pos]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const el = nodeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      d.moved = true;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const x = Math.min(Math.max(8, ev.clientX - d.dx), window.innerWidth - w - 8);
      const y = Math.min(Math.max(8, ev.clientY - d.dy), window.innerHeight - h - 8);
      setPos({ x, y });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const d = dragRef.current;
      dragRef.current = null;
      if (d?.moved) {
        setPos((p) => {
          if (p) { try { localStorage.setItem(LS_BANNER_POS, JSON.stringify(p)); } catch {} }
          return p;
        });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const toggleCollapsed = useCallback((next: boolean) => {
    setCollapsed(next);
    try { localStorage.setItem(LS_BANNER_COLLAPSED, next ? '1' : '0'); } catch {}
  }, []);

  if (!isPreview || !mounted) return null;
  const def = getActorDef(actor);

  // Positioning: custom coords once dragged, else default bottom-center.
  const positioned = pos
    ? { left: pos.x, top: pos.y }
    : { left: '50%', bottom: 16, transform: 'translateX(-50%)' };

  // Collapsed: minimal draggable pill that expands on click.
  if (collapsed) {
    return (
      <div
        ref={nodeRef}
        style={positioned as React.CSSProperties}
        className="fixed z-[80]"
      >
        <button
          onPointerDown={onPointerDown}
          onClick={() => { if (!dragRef.current?.moved) toggleCollapsed(false); }}
          title="Previewing — click to expand, drag to move"
          className="flex touch-none items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50/95 py-1 pl-2 pr-2.5 shadow-lg backdrop-blur hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-950/80"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/30 text-amber-700 dark:text-amber-300">
            <Eye className="h-3 w-3" />
          </span>
          <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-100">Preview</span>
          <ChevronUp className="h-3 w-3 text-amber-700/80 dark:text-amber-300/70" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={nodeRef}
      style={positioned as React.CSSProperties}
      className="fixed z-[80] max-w-[calc(100vw-1rem)]"
    >
      <div className="flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50/95 py-1.5 pl-1.5 pr-2 shadow-lg backdrop-blur dark:border-amber-500/40 dark:bg-amber-950/80">
        <span
          onPointerDown={onPointerDown}
          title="Drag to move"
          className="flex shrink-0 cursor-grab touch-none items-center text-amber-600/70 active:cursor-grabbing dark:text-amber-300/60"
        >
          <GripVertical className="h-4 w-4" />
        </span>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400/30 text-amber-700 dark:text-amber-300">
          <Eye className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-xs font-semibold text-amber-900 dark:text-amber-100">
            Previewing as {def.label}
          </p>
          <p className="hidden truncate text-[10px] text-amber-700/80 dark:text-amber-300/70 sm:block">
            {def.replayFirstRun ? 'First-run experience replays every load' : 'Pro plan · every tool unlocked'}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={switching}
            className="ml-1 flex items-center gap-1 rounded-full border border-amber-300/70 bg-white/70 px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-white disabled:opacity-60 dark:bg-amber-900/40 dark:text-amber-100"
          >
            Switch <ChevronsUpDown className="h-3 w-3" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-64">
            <DropdownMenuLabel className="flex items-center gap-2 text-xs">
              <UserCog className="h-3.5 w-3.5" /> View the app as
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {ACTORS.map((a) => (
              <DropdownMenuItem
                key={a.id}
                onClick={() => setActor(a.id)}
                className="flex flex-col items-start gap-0.5 py-2"
              >
                <span className="flex w-full items-center justify-between text-sm font-medium">
                  {a.label}
                  {a.id === actor && <Check className="h-3.5 w-3.5 text-primary" />}
                </span>
                <span className="text-[11px] text-muted-foreground">{a.description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          onClick={() => setActor('self')}
          disabled={switching}
          className="flex items-center gap-1 rounded-full bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
        >
          <LogOut className="h-3 w-3" /> Exit
        </button>

        <button
          onClick={() => toggleCollapsed(true)}
          title="Minimize"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-amber-700 hover:bg-amber-200/60 dark:text-amber-300 dark:hover:bg-amber-900/50"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
