import type { WeekdayBreakdown, WeekdayValues } from '#src/domain/index.ts';
import type { ChartGroup, ChartGroupBar } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';
import { SHORT_NAMES } from '#src/web/calendar-heatmap.ts';
import { countNote, prCount } from '#src/web/format.ts';

export const WEEKDAY_STATISTICS = ['median', 'p90'] as const;

function barsOf(values: WeekdayValues, unit: string | undefined, day: WorkingDay): ChartGroupBar[] {
  return WEEKDAY_STATISTICS.map((series) => {
    const value = values[series] ?? null;
    const text = day.format(unit, value);
    return { series, value, text, title: SHORT_NAMES[values.weekday], detail: `${series} ${text}` };
  });
}

export function weekdayGroupsOf({ days }: WeekdayBreakdown, unit: string | undefined, day: WorkingDay): ChartGroup[] {
  return days.map((values) => ({
    label: SHORT_NAMES[values.weekday],
    note: countNote(values.n, values.lowSample),
    faded: values.lowSample === true,
    bars: barsOf(values, unit, day),
  }));
}

export function leftOutLine({ nonWorking }: WeekdayBreakdown): string | null {
  if (!nonWorking) return null;
  return `${prCount(nonWorking)} left out: ready for review on a non-working day`;
}
