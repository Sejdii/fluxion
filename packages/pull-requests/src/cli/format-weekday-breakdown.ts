import type { PullRequestMetricResult, WeekdayBreakdown, WeekdayValues } from '#src/domain/index.ts';
import { columns, type Query } from '@fluxion/insight/cli';
import { medianP90Cells } from '#src/cli/format-median-p90.ts';
import { headerLines } from '#src/cli/format-header.ts';
import { formatReadingJson } from '#src/cli/format-reading-json.ts';

const HEADING = ['weekday', 'n', 'median', 'p90'];

type WeekdayBreakdownResult = PullRequestMetricResult & { weekdayBreakdown: WeekdayBreakdown };

function weekdayLabel(weekday: string): string {
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`;
}

function cellsOf({ weekday, n, lowSample, ...values }: WeekdayValues, unit: string | undefined): string[] {
  return [weekdayLabel(weekday), String(n), ...medianP90Cells(values, lowSample, unit)];
}

function noteLines({ nonWorking, partial }: WeekdayBreakdown): string {
  return [
    ...(nonWorking ? [`left out, ready on a non-working day: ${nonWorking}`] : []),
    ...(partial ? ['partial (migration)'] : []),
  ]
    .map((note) => `${note}\n`)
    .join('');
}

export function hasWeekdayBreakdown(result: PullRequestMetricResult): result is WeekdayBreakdownResult {
  return result.weekdayBreakdown !== undefined;
}

export function formatWeekdayBreakdownTable(result: WeekdayBreakdownResult): string {
  const { weekdayBreakdown, unit } = result;
  const table = columns([HEADING, ...weekdayBreakdown.days.map((day) => cellsOf(day, unit))]);
  return `${headerLines(result)}${noteLines(weekdayBreakdown)}${table}`;
}

export function formatWeekdayBreakdownJson(query: Query, result: WeekdayBreakdownResult): string {
  return formatReadingJson(query, result, result.weekdayBreakdown);
}
