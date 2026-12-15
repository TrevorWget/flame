import {
  DndContext,
  DragCancelEvent,
  DragEndEvent,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, type CSSProperties, type ReactNode } from 'react';

import { Table } from '../Table/Table';
import classes from './SortableTable.module.css';

export interface SortEnd {
  sourceIndex: number;
  destinationIndex: number | null;
}

interface Props<T extends { id: number }> {
  headers: string[];
  items: T[];
  onDragEnd: (result: SortEnd) => void;
  renderRow: (item: T, snapshot: { isDragging: boolean }) => ReactNode;
}

// Matches react-beautiful-dnd: 5px before a mouse drag starts, so a click on
// a row action still fires, and a 120ms touch hold before a touch drag starts.
const sensors = {
  mouse: { activationConstraint: { distance: 5 } },
  touch: { activationConstraint: { delay: 120, tolerance: 0 } },
  keyboard: {
    coordinateGetter: sortableKeyboardCoordinates,
    keyboardCodes: {
      start: [KeyboardCode.Space],
      cancel: [KeyboardCode.Esc],
      end: [KeyboardCode.Space],
    },
  },
};

const setPageDragging = (dragging: boolean) => {
  document.body.style.cursor = dragging ? 'grabbing' : '';
  document.body.style.userSelect = dragging ? 'none' : '';
};

/**
 * One-column reorder for the settings tables. The whole row is the handle:
 * pointer, touch, and keyboard (Space, arrows, Escape).
 */
export function SortableTable<T extends { id: number }>({
  headers,
  items,
  onDragEnd,
  renderRow,
}: Props<T>): JSX.Element {
  const dndSensors = useSensors(
    useSensor(MouseSensor, sensors.mouse),
    useSensor(TouchSensor, sensors.touch),
    useSensor(KeyboardSensor, sensors.keyboard)
  );

  useEffect(() => () => setPageDragging(false), []);

  const report = (activeId: unknown, overId: unknown) => {
    const sourceIndex = items.findIndex((item) => item.id === activeId);
    const destination =
      overId == null ? -1 : items.findIndex((item) => item.id === overId);

    onDragEnd({
      sourceIndex,
      destinationIndex: destination < 0 ? null : destination,
    });
  };

  const handleDragStart = () => {
    setPageDragging(true);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setPageDragging(false);
    report(active.id, over?.id);
  };

  const handleDragCancel = ({ active }: DragCancelEvent) => {
    setPageDragging(false);
    report(active.id, null);
  };

  return (
    <DndContext
      sensors={dndSensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <SortableContext
        items={items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <Table headers={headers} className={classes.table}>
          {items.map((item) => (
            <SortableRow key={item.id} id={item.id}>
              {(isDragging) => renderRow(item, { isDragging })}
            </SortableRow>
          ))}
        </Table>
      </SortableContext>
    </DndContext>
  );
}

interface RowProps {
  id: number;
  children: (isDragging: boolean) => ReactNode;
}

const SortableRow = ({ id, children }: RowProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  const transformValue = CSS.Translate.toString(transform);

  return (
    <tr
      ref={setNodeRef}
      className={classes.row}
      data-dragging={isDragging ? 'true' : undefined}
      data-moving={transformValue ? 'true' : undefined}
      style={
        {
          '--row-transform': transformValue ?? 'none',
          '--row-transition': transformValue
            ? transition ?? 'transform 0ms linear'
            : undefined,
        } as CSSProperties
      }
      {...attributes}
      {...listeners}
    >
      {children(isDragging)}
    </tr>
  );
};
