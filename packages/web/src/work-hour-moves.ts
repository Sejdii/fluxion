import type { WorkSchedule } from '@fluxion/insight';
import { MINUTES_PER_DAY, minutesOf, timeOf } from '#src/work-time.ts';

export type Edge = 'start' | 'end';

export const STEP_MINUTES = 30;
const LAST_STEP = MINUTES_PER_DAY - STEP_MINUTES;

function withinDay(minutes: number): number {
  return Math.min(LAST_STEP, Math.max(0, minutes));
}

function otherEdge(schedule: WorkSchedule, edge: Edge): number | undefined {
  const other = schedule[edge === 'start' ? 'end' : 'start'];
  return other === '' ? undefined : minutesOf(other);
}

export function stepped(schedule: WorkSchedule, edge: Edge, delta: number): WorkSchedule {
  const from = minutesOf(schedule[edge]);
  const to = withinDay(from + delta);
  const other = otherEdge(schedule, edge);
  const backwards = Math.sign(to - from) !== Math.sign(delta);
  const towardsOther = (edge === 'start') === delta > 0;
  const crosses = towardsOther && other !== undefined && (edge === 'start' ? to >= other : to <= other);
  return backwards || crosses ? schedule : { ...schedule, [edge]: timeOf(to) };
}

function limitsOf(schedule: WorkSchedule, edge: Edge): [number, number] {
  const other = otherEdge(schedule, edge);
  if (other === undefined) return [0, LAST_STEP];
  if (edge === 'start') return [0, (Math.ceil(other / STEP_MINUTES) - 1) * STEP_MINUTES];
  return [(Math.floor(other / STEP_MINUTES) + 1) * STEP_MINUTES, LAST_STEP];
}

export function draggedTo(schedule: WorkSchedule, edge: Edge, minutes: number): WorkSchedule {
  const [lowest, highest] = limitsOf(schedule, edge);
  if (lowest > highest) return schedule;
  const snapped = Math.round(minutes / STEP_MINUTES) * STEP_MINUTES;
  return { ...schedule, [edge]: timeOf(Math.min(highest, Math.max(lowest, snapped))) };
}
