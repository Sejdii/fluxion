import type { GroupResult } from '@fluxion/insight';
import type { WorkingDay } from '@fluxion/insight/web';
import { formatValue, type Scale } from '#src/format.ts';

export type { WorkingDay };

const HOURS_PER_CLOCK_DAY = 24;

function dayOf(scale: Scale, scheduled: boolean): WorkingDay {
  return { ...scale, scheduled, format: (unit, value) => formatValue(unit, value, scale) };
}

export const CLOCK_DAY: WorkingDay = dayOf({ hours: HOURS_PER_CLOCK_DAY }, false);

export function workingDayOf(
  result: Pick<GroupResult, 'workSchedule' | 'dayHours'> | null | undefined,
  decimals?: Readonly<Record<string, number>>,
): WorkingDay {
  if (!result) return dayOf({ hours: HOURS_PER_CLOCK_DAY, decimals }, false);
  return dayOf({ hours: result.dayHours, decimals }, result.workSchedule !== undefined);
}
