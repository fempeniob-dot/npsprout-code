'use client';
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type Dispatch, type ReactNode } from 'react';
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, rectSwappingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeftRight, Maximize2, Minimize2, Monitor, X, UserPlus, ArrowDownToLine } from 'lucide-react';
import AgentChat from './agent-chat';
import { AgentAvatar } from './primitives';
import AgentCharacter from './agent-character';
import { moodFromActivity } from '@/lib/ai-team/character/mood';
import { AI_AGENTS, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { workspaceGrid, type WorkspaceLayout, type WorkspaceAction, type AgentId } from '@/lib/ai-team/workspace-layout';
import type { ChatTabActivity } from '@/lib/ai-team/chat-tabs';
import styles from './agent-workspace.module.css';
import { useMascotDrag } from './mascot-drag';
import { MASCOT_DROP_EVENT, type MascotDrop } from '@/lib/ai-team/mascot-drop';
import { quotedMessage, type SharedDraft } from '@/lib/ai-team/shared-draft';
import { toast } from 'sonner';
import { usePhoneLayout } from '@/hooks/use-phone-layout';

type Props = Omit<ComponentProps<typeof AgentChat>, 'agent'> & {
  layout: WorkspaceLayout; dispatch: Dispatch<WorkspaceAction>; openAgent: (id: AgentId) => void;
  activityOf: (id: AgentId) => ChatTabActivity; onEmpty: () => void; draftAgent: AgentId;
};
export function AddTeammate({ ids, openAgent }: { ids: AgentId[]; openAgent: (id: AgentId) => void }) {
  return <details data-add-teammate className={styles.addMenu}><summary><UserPlus size={15} />Add teammate</summary><div>{AI_AGENTS.filter(a => !ids.includes(a.id)).map(a => <button key={a.id} type="button" aria-label={`Add ${a.name}`} disabled={!a.available && !a.standby} onClick={e => { openAgent(a.id); e.currentTarget.closest('details')?.removeAttribute('open'); }}><AgentAvatar agent={a} size={26} frameless /><span>{a.name}<small>{a.standby ? 'Standby only' : a.available ? a.role : 'Coming soon'}</small></span></button>)}{ids.length === AI_AGENTS.length && <p>Everyone is here.</p>}</div></details>;
}
function Panel({ id, hidden, focused, maximized, activity, dispatch, onHide, onMove, onBrowser, children }: {
  id: AgentId; hidden: boolean; focused: boolean; maximized: boolean; activity: ChatTabActivity;
  dispatch: Dispatch<WorkspaceAction>; onHide: (id: AgentId, type: 'close' | 'minimize') => void; onMove?: () => void; onBrowser: () => void; children: ReactNode;
}) {
  const agent = getAiAgent(id);
  const mascotDrag = useMascotDrag();
  const phone = usePhoneLayout();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({ id, disabled: hidden || maximized || phone });
  return <section ref={setNodeRef} id={`agent-panel-${id}`} data-agent-window={id} data-focused={focused} data-dragging={isDragging || undefined} data-drop-target={isOver && !isDragging || undefined} hidden={hidden} tabIndex={-1} aria-label={`${agent.name} panel`} className={styles.panel}
    style={{ '--agent-tint': agent.tint, '--agent-ink': agent.ink, display: hidden ? 'none' : undefined, transform: CSS.Transform.toString(transform), transition } as CSSProperties}
    onFocusCapture={() => dispatch({ type: 'focus', id })} onPointerDownCapture={() => dispatch({ type: 'focus', id })}>
    <header className={styles.header}>
      <button type="button" className={styles.avatar} data-mascot-source={mascotDrag.active?.id === id && mascotDrag.active.origin === 'panel' || undefined} aria-label={`Drag ${agent.name} back to the team`} title="Drag this avatar back to the team · double-click to huddle" onPointerDown={e => mascotDrag.begin(e, id, 'panel')} onClick={() => mascotDrag.consumeClick()} onDoubleClick={e => { e.preventDefault(); if (!mascotDrag.active) window.dispatchEvent(new Event('np:huddle-team')); }}>
        <AgentCharacter agent={agent} size={36} mood={moodFromActivity(activity, agent)} gaze={false} />
      </button>
      <button type="button" className={styles.identity} {...attributes} {...listeners} aria-label={`Move ${agent.name} panel`} title="Drag to swap panels · Space then arrow keys to move">
        <span className="min-w-0 flex-1"><strong>{agent.name}</strong><small>{agent.role}</small></span>
      </button>
      {agent.available && !agent.standby && <button type="button" className={styles.monitor} aria-label={`Toggle ${agent.name} work view`} title="Show or hide work inside this chat — work continues" onClick={onBrowser}><Monitor size={16} /></button>}
      {!phone && onMove && <button className={styles.icon} onClick={onMove} aria-label={`Swap ${agent.name} with next panel`} title="Swap with next panel"><ArrowLeftRight size={14} /></button>}
      {!phone && <button className={styles.returnButton} onClick={() => onHide(id, 'minimize')} aria-label={`Minimize ${agent.name}`} title="Return to team — chat saved, work continues"><ArrowDownToLine size={14} /><span className={styles.returnLabel}>Return to team</span></button>}
      {!phone && <button className={styles.icon} onClick={() => dispatch({ type: 'maximize', id })} aria-label={`${maximized ? 'Restore' : 'Maximize'} ${agent.name}`} title={maximized ? 'Restore arrangement' : 'Maximize panel'}>{maximized ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>}
      <button className={styles.icon} onClick={() => onHide(id, 'close')} aria-label={`Close ${agent.name} panel`} title="Hide panel — does not stop the agent"><X size={17} /></button>
    </header>
    <div className={styles.status} data-tone={activity.tone} role="status"><span title={activity.detail}>{activity.label} · {activity.detail}</span></div>
    {children}
  </section>;
}
export default function AgentWorkspace({ layout, dispatch, openAgent, activityOf, onEmpty, visible = true, draft, draftAgent, ...chat }: Props) {
  const phone = usePhoneLayout();
  const gridRef = useRef<HTMLDivElement>(null);
  const [shared, setShared] = useState<Partial<Record<AgentId, SharedDraft>>>({});
  const shareSequence = useRef(0);
  const [size, setSize] = useState({ width: 400, height: 520 });
  const [dragging, setDragging] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const shown = layout.panels.filter(p => p.visibility === 'visible');
  const ids = shown.map(p => p.id);
  const mobileFocus = ids.includes(layout.focused) ? layout.focused : ids[0];
  const minimized = layout.panels.filter(p => p.visibility === 'minimized');
  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) { const css = getComputedStyle(el); setSize({ width: el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), height: el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom) }); } });
    observer.observe(el); return () => observer.disconnect();
  }, []);
  const grid = workspaceGrid(layout.maximized ? 1 : shown.length, size.width, size.height, layout.rowHeight);
  function hide(id: AgentId, type: 'close' | 'minimize') {
    dispatch({ type, id });
    toast(`${getAiAgent(id).name} returned to the team. Conversation kept; any work continues.`);
    if (type === 'close' && shown.length === 1 && !minimized.length) onEmpty();
  }
  useEffect(() => {
    const returned = (event: Event) => { const detail = (event as CustomEvent<MascotDrop>).detail; if (detail?.action === 'return' && layout.panels.some(p => p.id === detail.id && p.visibility === 'visible')) hide(detail.id, 'close'); };
    window.addEventListener(MASCOT_DROP_EVENT, returned);
    return () => window.removeEventListener(MASCOT_DROP_EVENT, returned);
  }, [layout.panels, onEmpty]);
  // One stable keyed tree: minimizing, maximizing, swapping and overflow never remount chats.
  return <div className={styles.workspace} data-agent-workspace data-mascot-drop="workspace" data-workspace-dragging={dragging || undefined}>
    {phone && <div className={styles.toolbar}>
      <button className={styles.shortBack} type="button" aria-label="Back to practice" onClick={onEmpty}><X size={18} /></button>
      <AddTeammate ids={ids} openAgent={openAgent} />
      {phone && shown.length > 1 && <select className={styles.chatPicker} aria-label="Current teammate" value={mobileFocus} onChange={e => openAgent(e.target.value as AgentId)}>{shown.map(p => <option key={p.id} value={p.id}>{getAiAgent(p.id).name} · {activityOf(p.id).label}</option>)}</select>}
    </div>}
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={() => setDragging(true)} onDragCancel={() => setDragging(false)} onDragEnd={({ active, over }) => { setDragging(false); if (over) dispatch({ type: 'swap', id: active.id as AgentId, target: over.id as AgentId }); }}>
      <SortableContext items={ids} strategy={rectSwappingStrategy}>
        <div ref={gridRef} data-agent-grid className={styles.grid} style={{ gridTemplateColumns: grid.columns === 2 ? `minmax(min(340px, 100%), ${layout.split}fr) minmax(min(340px, 100%), ${100 - layout.split}fr)` : `repeat(${grid.columns}, minmax(0, 1fr))`, gridAutoRows: phone ? 'minmax(0, 1fr)' : `${grid.rowHeight}px` }}>
          {layout.panels.map(p => {
            const hidden = p.visibility !== 'visible' || (phone ? p.id !== mobileFocus : !!layout.maximized && layout.maximized !== p.id);
            const index = ids.indexOf(p.id);
            return <Panel key={`${chat.userId}:${p.id}`} id={p.id} hidden={hidden} focused={layout.focused === p.id} maximized={layout.maximized === p.id} activity={activityOf(p.id)} dispatch={dispatch} onHide={hide} onBrowser={() => window.dispatchEvent(new CustomEvent('np:toggle-agent-work', { detail: { agentId: p.id } }))}
              onMove={!hidden && ids.length > 1 && !layout.maximized ? () => dispatch({ type: 'swap', id: p.id, target: ids[(index + 1) % ids.length] }) : undefined}>
              <div className={styles.chatSurface}>
              <AgentChat {...chat} agent={getAiAgent(p.id)} visible={visible && !hidden} draft={p.id === draftAgent ? draft : null} sharedDraft={shared[p.id]} onShareMessage={(target, text) => { if (!getAiAgent(target).available || getAiAgent(target).standby) return; setShared(value => ({ ...value, [target]: { id: ++shareSequence.current, text: quotedMessage(getAiAgent(p.id).name, text) } })); openAgent(target); toast(`Copied to ${getAiAgent(target).name}'s draft. Review before sending.`); }} onSwitchAgent={openAgent} className="min-h-0 flex-1" />
              </div>
            </Panel>;
          })}
          {!shown.length && <p className={styles.empty}>Your panels are minimized. Restore one below or choose a mascot. Tasks keep running.</p>}
        </div>
      </SortableContext>
    </DndContext>
    {minimized.length > 0 && <div className={styles.tray} aria-label="Minimized panels"><span>Minimized</span>{minimized.map(p => <button key={p.id} onClick={() => openAgent(p.id)} aria-label={`Restore ${getAiAgent(p.id).name} panel`}><AgentAvatar agent={getAiAgent(p.id)} size={24} />{getAiAgent(p.id).name} · {activityOf(p.id).label}</button>)}</div>}
  </div>;
}
