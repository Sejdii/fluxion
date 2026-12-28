import type { WeekdayBreakdown, WeekdayDurations } from '#src/domain/index.ts';
import type { ChartGroup, ChartGroupBar } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { countNote } from '#src/web/format.ts';

export const WEEKDAY_STATISTICS = ['median', 'p90'] as const;

function labelOf({ weekday }: WeekdayDurations): string {
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`;
}

function barsOf(durations: WeekdayDurations, unit: string | undefined, day: WorkingDay): ChartGroupBar[] {
  return WEEKDAY_STATISTICS.map((series) => {
    const value = durations[series] ?? null;
    const text = day.format(unit, value);
    return { series, value, text, title: labelOf(durations), detail: `${series} ${text}` };
  });
}

export function weekdayGroupsOf({ days }: WeekdayBreakdown, unit: string | undefined, day: WorkingDay): ChartGroup[] {
  return days.map((durations) => ({
    label: labelOf(durations),
    note: countNote(durations.n, durations.lowSample),
    faded: durations.lowSample === true,
    bars: barsOf(durations, unit, day),
  }));
}

export function leftOutLine({ nonWorking }: WeekdayBreakdown): string | null {
  if (!nonWorking) return null;
  return `${nonWorking} ${nonWorking === 1 ? 'PR' : 'PRs'} left out: ready for review on a non-working day`;
}
