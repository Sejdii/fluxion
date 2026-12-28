import type { PullRequestMetricResult, WeekdayBreakdown, WeekdayDurations } from '#src/domain/index.ts';
import { columns, type Query } from '@fluxion/insight/cli';
import { durationCells } from '#src/cli/format-durations.ts';
import { headerLines } from '#src/cli/format-header.ts';

const HEADING = ['weekday', 'n', 'median', 'p90'];

type WeekdayBreakdownResult = PullRequestMetricResult & { weekdayBreakdown: WeekdayBreakdown };

function weekdayLabel(weekday: string): string {
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`;
}

function cellsOf({ weekday, n, lowSample, ...durations }: WeekdayDurations): string[] {
  return [weekdayLabel(weekday), String(n), ...durationCells(durations, lowSample)];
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
  const { weekdayBreakdown } = result;
  const table = columns([HEADING, ...weekdayBreakdown.days.map(cellsOf)]);
  return `${headerLines(result)}${noteLines(weekdayBreakdown)}${table}`;
}

export function formatWeekdayBreakdownJson(
  query: Query,
  { weekdayBreakdown, range, unit, workSchedule, migration, damaged }: WeekdayBreakdownResult,
): string {
  const json = {
    ...query,
    range,
    ...(unit ? { unit } : {}),
    ...(workSchedule ? { workSchedule } : {}),
    ...(migration ? { migration } : {}),
    ...(damaged ? { damaged } : {}),
    ...weekdayBreakdown,
  };
  return `${JSON.stringify(json, null, 2)}\n`;
}
