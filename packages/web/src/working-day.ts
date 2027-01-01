import type { WorkSchedule } from '@fluxion/insight';
import type { WorkingDay } from '@fluxion/insight/web';
import { formatValue, type Scale } from '#src/format.ts';

export type { WorkingDay };

const HOURS_PER_CLOCK_DAY = 24;
const MINUTES_PER_HOUR = 60;

function dayOf(scale: Scale, scheduled: boolean): WorkingDay {
  return { ...scale, scheduled, format: (unit, value) => formatValue(unit, value, scale) };
}

export const CLOCK_DAY: WorkingDay = dayOf({ hours: HOURS_PER_CLOCK_DAY }, false);

export function hoursOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours + minutes / MINUTES_PER_HOUR;
}

export function workingDayOf(
  schedule: WorkSchedule | undefined,
  decimals?: Readonly<Record<string, number>>,
): WorkingDay {
  if (!schedule) return dayOf({ hours: HOURS_PER_CLOCK_DAY, decimals }, false);
  return dayOf({ hours: hoursOf(schedule.end) - hoursOf(schedule.start), decimals }, true);
}
