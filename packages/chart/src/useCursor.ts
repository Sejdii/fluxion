import { useState, type KeyboardEvent } from 'react';
import { tooltipLines } from '#src/Tooltip.tsx';
import type { ChartProps, PeriodSelection } from '#src/types.ts';
import type { Span } from '#src/useDragSelection.ts';

const TOO_FEW = 'Select at least two periods to zoom';

interface Place {
  periods: string;
  index: number;
  anchor: number | null;
}

export interface Said {
  text: string;
  count: number;
}

export interface Cursor {
  index: number | null;
  span: Span | null;
  said: Said;
  drop(): void;
  focus(): void;
  blur(): void;
  press(event: KeyboardEvent): void;
}

export interface CursorOptions {
  isDragging(): boolean;
  onMove(): void;
}

function spanOf({ index, anchor }: Place): Span | null {
  if (anchor === null || anchor === index) return null;
  return { first: Math.min(anchor, index), last: Math.max(anchor, index) };
}

function targetOf(key: string, index: number, last: number): number | null {
  if (key === 'ArrowLeft') return Math.max(index - 1, 0);
  if (key === 'ArrowRight') return Math.min(index + 1, last);
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return null;
}

function periodMessage(props: ChartProps, index: number): string {
  const period = props.periods[index];
  return period ? tooltipLines({ ...props, period, showP90: props.kind === 'line' }).join(', ') : '';
}

function placeMessage(props: ChartProps, selection: PeriodSelection, place: Place): string {
  const span = spanOf(place);
  if (!span) return periodMessage(props, place.index);
  return `Selected ${selection.speak(span.first, span.last)}, ${span.last - span.first + 1} periods`;
}

function chooseMessage(props: ChartProps, index: number): string {
  const key = props.periods[index]?.period;
  if (!props.onSelectPeriod || key === undefined) return TOO_FEW;
  const wasSelected = key === props.selectedPeriod;
  props.onSelectPeriod(key);
  return wasSelected ? `${key} no longer selected` : `${key} selected`;
}

function enter(props: ChartProps, selection: PeriodSelection, place: Place): string {
  const span = spanOf(place);
  if (!span) return chooseMessage(props, place.index);
  selection.onSelect(span.first, span.last, true);
  return '';
}

function isShortcut(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey;
}

interface Keyboard {
  props: ChartProps;
  place: Place;
  setPlace(place: Place): void;
  say(text: string): void;
  onMove(): void;
}

function moveTo({ props, setPlace, say, onMove }: Keyboard, selection: PeriodSelection, next: Place): void {
  setPlace(next);
  say(placeMessage(props, selection, next));
  onMove();
}

function movedBy(event: KeyboardEvent, place: Place, last: number): Place | null {
  if (event.key === 'Escape') return { ...place, anchor: null };
  const index = targetOf(event.key, place.index, last);
  if (index === null) return null;
  return { ...place, index, anchor: event.shiftKey ? (place.anchor ?? place.index) : null };
}

function pressed(keyboard: Keyboard, selection: PeriodSelection, event: KeyboardEvent): void {
  const { props, place, setPlace, say } = keyboard;
  const next = movedBy(event, place, props.periods.length - 1);
  if (next) moveTo(keyboard, selection, next);
  else if (event.key === 'Enter') {
    setPlace({ ...place, anchor: null });
    say(enter(props, selection, place));
  } else return;
  event.preventDefault();
}

function useSaid(): [Said, (text: string) => void] {
  const [said, setSaid] = useState<Said>({ text: '', count: 0 });
  return [said, (text) => setSaid(({ count }) => ({ text, count: count + 1 }))];
}

export function useCursor(props: ChartProps, { isDragging, onMove }: CursorOptions): Cursor {
  const periods = props.periods.map((period) => period.period).join();
  const latest: Place = { periods, index: props.periods.length - 1, anchor: null };
  const [saved, setPlace] = useState(latest);
  const [focused, setFocused] = useState(false);
  const [said, say] = useSaid();
  const place = saved.periods === periods ? saved : latest;
  const keyboard = { props, place, setPlace, say, onMove };
  const drop = () => setPlace({ ...place, anchor: null });

  return {
    index: focused ? place.index : null,
    span: spanOf(place),
    said,
    drop,
    focus() {
      setFocused(true);
      say(periodMessage(props, place.index));
      onMove();
    },
    blur() {
      setFocused(false);
      drop();
      say('');
    },
    press(event) {
      if (props.selection && !isDragging() && !isShortcut(event)) pressed(keyboard, props.selection, event);
    },
  };
}
