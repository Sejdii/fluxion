import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { PeriodSelection } from '#src/types.ts';

const DRAG_PIXELS = 5;

export interface Span {
  first: number;
  last: number;
}

export interface DragSelection {
  selected: Span | null;
  isDragged(): boolean;
  isPressed(): boolean;
  start(event: ReactPointerEvent<SVGElement>, indexAt: (x: number) => number): void;
}

function spanBetween(from: number, to: number): Span | null {
  return from === to ? null : { first: Math.min(from, to), last: Math.max(from, to) };
}

interface Drag {
  startX: number;
  periodAt(clientX: number): number;
  onDragged(): void;
  onChange(span: Span | null): void;
  onRelease(span: Span): void;
  onFinish(): void;
}

function listen(listeners: Partial<{ [Name in keyof WindowEventMap]: (event: WindowEventMap[Name]) => void }>) {
  const entries = Object.entries(listeners) as [string, EventListener][];
  entries.forEach(([name, listener]) => window.addEventListener(name, listener));
  return () => entries.forEach(([name, listener]) => window.removeEventListener(name, listener));
}

function trackDrag({ startX, periodAt, onDragged, onChange, onRelease, onFinish }: Drag): () => void {
  const from = periodAt(startX);
  let span: Span | null = null;
  const finish = () => {
    unlisten();
    onFinish();
    onChange(null);
  };
  const unlisten = listen({
    pointermove: ({ clientX, buttons }) => {
      if (buttons === 0) return finish();
      if (!span && Math.abs(clientX - startX) <= DRAG_PIXELS) return;
      span = spanBetween(from, periodAt(clientX));
      if (span) onDragged();
      onChange(span);
    },
    pointerup: () => {
      finish();
      if (span) onRelease(span);
    },
    pointercancel: finish,
    blur: finish,
    keydown: ({ key }) => {
      if (key !== 'Escape') return;
      onDragged();
      finish();
    },
  });
  return finish;
}

export function useDragSelection(selection: PeriodSelection | undefined): DragSelection {
  const [selected, setSelected] = useState<Span | null>(null);
  const dragged = useRef(false);
  const pressed = useRef(false);
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => () => stop.current(), []);

  const start: DragSelection['start'] = (event, indexAt) => {
    dragged.current = false;
    const svg = event.currentTarget.ownerSVGElement;
    if (!selection || !svg || event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    stop.current();
    pressed.current = true;
    stop.current = trackDrag({
      startX: event.clientX,
      periodAt: (clientX) => indexAt(clientX - svg.getBoundingClientRect().left),
      onDragged: () => (dragged.current = true),
      onChange: setSelected,
      onFinish: () => (pressed.current = false),
      onRelease: ({ first, last }) => selection.onSelect(first, last, false),
    });
  };

  return { selected, isDragged: () => dragged.current, isPressed: () => pressed.current, start };
}
