import { columns, NO_VALUE, scheduleLine, weekdayLabel, type Query } from '@fluxion/insight/cli';
import type { GitMetricResult, WeekdayRate, WeekdayRates } from '#src/domain/index.ts';

const TWO_DECIMALS = 2;

type WeekdayRatesResult = GitMetricResult & { weekdayRates: WeekdayRates };

function cellsOf({ weekday, dayCount, total, dailyRate }: WeekdayRate): string[] {
  const rate = dailyRate === undefined ? NO_VALUE : dailyRate.toFixed(TWO_DECIMALS);
  return [weekdayLabel(weekday), rate, String(total), String(dayCount)];
}

export function hasWeekdayRates(result: GitMetricResult): result is WeekdayRatesResult {
  return result.weekdayRates !== undefined;
}

export function formatWeekdaysTable(query: Query, { weekdayRates, unit, workSchedule }: WeekdayRatesResult): string {
  const { days, nonWorking } = weekdayRates;
  const note = nonWorking ? `left out, committed on a non-working day: ${nonWorking}\n` : '';
  const heading = ['weekday', `${query.metric} (${unit})`, 'total', 'days'];
  return `${scheduleLine(workSchedule)}${note}${columns([heading, ...days.map(cellsOf)])}`;
}

export function formatWeekdaysJson(query: Query, { weekdayRates, ...result }: WeekdayRatesResult): string {
  return `${JSON.stringify({ ...query, ...result, rows: undefined, weekdayRates: undefined, ...weekdayRates }, null, 2)}\n`;
}
