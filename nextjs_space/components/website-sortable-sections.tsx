'use client';

/**
 * Drag-to-reorder list of the page's sections (canvas sidebar). Pointer, touch
 * (150 ms press) and keyboard (space, arrows, space) all work. The order change
 * goes through the caller's setForm so it enters undo history and autosaves.
 */

import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  ids: string[];
  labelFor: (id: string) => string;
  selected: string;
  onSelect: (id: string) => void;
  onReorder: (next: string[]) => void;
  className?: string;
}

function Row({ id, label, selected, onSelect }: { id: string; label: string; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex shrink-0 items-stretch rounded-lg', isDragging && 'z-10 opacity-80 shadow-md', selected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${label}`}
        title="Drag to reorder"
        className={cn('flex min-h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-lg active:cursor-grabbing', selected ? 'text-primary-foreground/80' : 'text-muted-foreground')}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className="min-h-11 flex-1 whitespace-nowrap py-2 pr-3 text-left text-sm"
      >
        {label}
      </button>
    </li>
  );
}

export function WebsiteSortableSections({ ids, labelFor, selected, onSelect, onReorder, className }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <nav aria-label="Website sections" className={className}>
          <ul className="flex gap-2 overflow-x-auto pb-2 xl:flex-col">
            {ids.map(id => <Row key={id} id={id} label={labelFor(id)} selected={selected === id} onSelect={() => onSelect(id)} />)}
          </ul>
        </nav>
      </SortableContext>
    </DndContext>
  );
}
