import type { WeekdayRate, WeekdayRates } from '#src/domain/index.ts';
import type { ChartGroup } from '@fluxion/chart';
import type { WorkingDay } from '@fluxion/insight/web';

function shortNameOf(weekday: WeekdayRate['weekday']): string {
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`;
}

function counted(count: number, noun: string): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? noun : `${noun}s`}`;
}

function groupOf({ weekday, dayCount, total, dailyRate }: WeekdayRate, unit: string, day: WorkingDay): ChartGroup {
  const label = shortNameOf(weekday);
  const value = dailyRate ?? null;
  const text = day.format(unit, value);
  return {
    label,
    note: `${total.toLocaleString('en-US')} in ${counted(dayCount, 'day')}`,
    faded: false,
    bars: [{ series: 'rate', value, text, title: label, detail: `daily rate ${text}` }],
  };
}

export function weekdayGroupsOf({ days }: WeekdayRates, unit: string, day: WorkingDay): ChartGroup[] {
  return days.map((rate) => groupOf(rate, unit, day));
}

export function leftOutLine({ nonWorking }: WeekdayRates): string | null {
  return nonWorking ? `${counted(nonWorking, 'commit')} left out: committed on a non-working day` : null;
}
