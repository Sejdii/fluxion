import type { WorkSchedule } from '@fluxion/insight';
import type { KeyboardEvent, PointerEvent } from 'react';
import { draggedTo, STEP_MINUTES, stepped, type Edge } from '#src/work-hour-moves.ts';
import { MINUTES_PER_DAY, minutesOf, percentOfDay } from '#src/work-time.ts';

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -STEP_MINUTES,
  ArrowDown: -STEP_MINUTES,
  ArrowRight: STEP_MINUTES,
  ArrowUp: STEP_MINUTES,
};

function minutesUnder({ clientX, currentTarget }: PointerEvent<HTMLElement>): number {
  const { left, width } = currentTarget.parentElement!.getBoundingClientRect();
  return ((clientX - left) / width) * MINUTES_PER_DAY;
}

function handlersFor(edge: Edge, schedule: WorkSchedule, onChange: (schedule: WorkSchedule) => void) {
  return {
    onKeyDown(event: KeyboardEvent) {
      const delta = KEY_STEPS[event.key];
      if (delta === undefined) return;
      event.preventDefault();
      onChange(stepped(schedule, edge, delta));
    },
    onPointerDown(event: PointerEvent<HTMLElement>) {
      event.preventDefault();
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      onChange(draggedTo(schedule, edge, minutesUnder(event)));
    },
  };
}

interface WorkHandleProps {
  dayName: string;
  edge: Edge;
  schedule: WorkSchedule;
  onChange(schedule: WorkSchedule): void;
}

export function WorkHandle({ dayName, edge, schedule, onChange }: WorkHandleProps) {
  const time = schedule[edge];
  return (
    <span
      role="slider"
      tabIndex={0}
      className="week-handle"
      aria-label={`${dayName} work ${edge}`}
      aria-valuemin={0}
      aria-valuemax={MINUTES_PER_DAY - 1}
      aria-valuenow={minutesOf(time)}
      aria-valuetext={time}
      style={{ left: percentOfDay(minutesOf(time)) }}
      {...handlersFor(edge, schedule, onChange)}
    />
  );
}
