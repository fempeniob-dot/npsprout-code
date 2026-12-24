'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, KeyboardSensor,
  useSensor, useSensors, useDraggable, useDroppable, pointerWithin, rectIntersection,
  defaultDropAnimationSideEffects, type KeyboardCoordinateGetter, type CollisionDetection,
} from '@dnd-kit/core';
import { useReducedMotion } from 'framer-motion';

const stageOrder = ['to_contact', 'contacted', 'warm', 'referring'];
const labels: Record<string, string> = { to_contact: 'To Contact', contacted: 'Contacted', warm: 'Warm', referring: 'Referring' };
// Keyboard users jump between columns rather than moving a few pixels at a time.
const columnCoordinates: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) return;
  event.preventDefault();
  const stage = String(context.over?.id ?? context.active?.data.current?.stage);
  const index = stageOrder.indexOf(stage);
  const direction = ['ArrowRight', 'ArrowDown'].includes(event.code) ? 1 : -1;
  const target = stageOrder[index + direction];
  const rect = context.droppableRects.get(target);
  const activeRect = context.collisionRect;
  if (!rect || !activeRect) return currentCoordinates;
  return {
    x: currentCoordinates.x + rect.left + rect.width / 2 - (activeRect.left + activeRect.width / 2),
    y: currentCoordinates.y + rect.top + rect.height / 2 - (activeRect.top + activeRect.height / 2),
  };
};
const columnCollision: CollisionDetection = (args) => args.pointerCoordinates
  ? pointerWithin(args) // Dropping outside the board cancels instead of choosing a nearby column.
  : rectIntersection(args);

export function PipelineDragDrop({ children, onMove }: {
  children: ReactNode;
  onMove: (id: string, stage: string) => void;
}) {
  const id = useId();
  const reducedMotion = useReducedMotion();
  const [preview, setPreview] = useState<ReactNode>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 7 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }),
  );
  return (
    <DndContext id={id} sensors={sensors} collisionDetection={columnCollision}
      accessibility={{
        screenReaderInstructions: { draggable: 'Press Space to pick up this contact. Use arrow keys to choose a pipeline stage. Press Space to drop, or Escape to cancel. The actions menu is also available.' },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${active.data.current?.name}.`,
          onDragOver: ({ over }) => over ? `Over ${labels[String(over.id)]}.` : 'Outside the pipeline. Drop to cancel.',
          onDragEnd: ({ over }) => over ? `Dropped in ${labels[String(over.id)]}.` : 'Move cancelled.',
          onDragCancel: () => 'Move cancelled.',
        },
      }}
      onDragStart={({ active }) => setPreview(active.data.current?.preview ?? null)}
      onDragCancel={() => setPreview(null)}
      onDragEnd={({ active, over }) => {
        setPreview(null);
        if (over && stageOrder.includes(String(over.id)) && active.data.current?.stage !== over.id) {
          onMove(String(active.id), String(over.id));
        }
      }}
    >
      <p className="mb-3 text-xs text-muted-foreground">Drag a card to another stage, or use its three-dot menu. On touch screens, hold briefly to pick it up.</p>
      {children}
      <DragOverlay zIndex={60} dropAnimation={reducedMotion ? null : {
        duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.25' } } }),
      }}>
        {preview ? <div aria-hidden="true" className="pointer-events-none cursor-grabbing rounded-2xl bg-background shadow-2xl ring-2 ring-primary/50 [&>*]:shadow-none">{preview}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}

export function PipelineDropColumn({ stage, children }: { stage: string; children: ReactNode }) {
  const { setNodeRef, isOver, active } = useDroppable({ id: stage });
  const highlighted = isOver && active?.data.current?.stage !== stage;
  return <div ref={setNodeRef} data-pipeline-stage={stage}
    className={`min-w-0 space-y-2 rounded-2xl p-1 transition-colors duration-200 motion-reduce:transition-none ${highlighted ? 'bg-primary/10 ring-2 ring-primary/60' : active ? 'bg-primary/5 ring-1 ring-primary/20' : ''}`}>
    {children}
    {active && <p className={`py-2 text-center text-xs ${highlighted ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{highlighted ? `Drop to move to ${labels[stage]}` : labels[stage]}</p>}
  </div>;
}

export function PipelineDraggableCard({ id, stage, name, disabled, children }: {
  id: string; stage: string; name: string; disabled: boolean; children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id, disabled, data: { stage, name, preview: children },
  });
  const suppressClick = useRef(false);
  useEffect(() => { if (isDragging) suppressClick.current = true; }, [isDragging]);
  return <div ref={setNodeRef} {...attributes} {...listeners}
    role="group" aria-roledescription="draggable contact" aria-label={`${name}, ${labels[stage]}${disabled ? ', saving' : ''}`}
    aria-busy={disabled} data-pipeline-contact={id}
    onPointerDownCapture={() => { suppressClick.current = false; }}
    onMouseDown={(event) => {
      if (!(event.target as HTMLElement).closest('button, a, [role="menuitem"]')) listeners?.onMouseDown?.(event);
    }}
    onTouchStart={(event) => {
      if (!(event.target as HTMLElement).closest('button, a, [role="menuitem"]')) listeners?.onTouchStart?.(event);
    }}
    onKeyDown={(event) => {
      if (event.target === event.currentTarget) listeners?.onKeyDown?.(event);
    }}
    onClickCapture={(event) => {
      if (suppressClick.current) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }
    }}
    style={{ touchAction: 'pan-y' }}
    className={`select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-opacity duration-150 motion-reduce:transition-none ${isDragging ? 'opacity-25 cursor-grabbing' : disabled ? 'cursor-wait opacity-70' : 'cursor-grab [&>*]:cursor-grab'}`}
  >{children}</div>;
}
