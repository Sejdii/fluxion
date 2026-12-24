import { calendarDateOf, calendarZoneOf } from '../calendar/time-zone.js';
import { dayAfter } from '../calendar/dates.js';
import type { DateRange } from '../calendar/date-range.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { MONDAY_FIRST, weekdayOf, type Weekday, type WorkSchedule } from '../calendar/work-schedule.js';

export interface CalendarHeatmapCell {
  date: string;
  count: number;
}

export interface CalendarHeatmap {
  weekdays: Weekday[];
  cells: CalendarHeatmapCell[];
  first: string;
  last: string;
  thresholds: number[];
  outside: number;
  total: number;
  timeZone: string;
}

interface CalendarHeatmapInput {
  pullRequests: PullRequestActivity[];
  range: DateRange;
  now: Date;
  schedule?: WorkSchedule | undefined;
}

const QUARTILES = [0.25, 0.5, 0.75, 1];

function weekdayOfDate(date: string): Weekday {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return weekdayOf({ year, month, day });
}

function datesBetween(first: string, last: string): string[] {
  const dates: string[] = [];
  for (let date = first; date <= last; date = dayAfter(date)) dates.push(date);
  return dates;
}

function thresholdsOf(counts: number[]): number[] {
  const sorted = counts.filter((count) => count > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  const bounds = QUARTILES.map((share) => sorted[Math.ceil(share * sorted.length) - 1] as number);
  return [...new Set(bounds)];
}

export function calendarHeatmapOf({ pullRequests, range, now, schedule }: CalendarHeatmapInput): CalendarHeatmap {
  const timeZone = calendarZoneOf(schedule);
  const weekdays = schedule ? [...schedule.days] : [...MONDAY_FIRST];
  const today = calendarDateOf(now, timeZone);
  const last = range.until < today ? range.until : today;
  const merges = new Map<string, number>();
  let outside = 0;
  for (const pullRequest of pullRequests) {
    const date = calendarDateOf(pullRequest.mergedAt, timeZone);
    if (!weekdays.includes(weekdayOfDate(date))) outside += 1;
    else merges.set(date, (merges.get(date) ?? 0) + 1);
  }
  const cells = datesBetween(range.since, last)
    .filter((date) => weekdays.includes(weekdayOfDate(date)))
    .map((date) => ({ date, count: merges.get(date) ?? 0 }));
  return {
    weekdays,
    cells,
    first: range.since,
    last,
    thresholds: thresholdsOf(cells.map((cell) => cell.count)),
    outside,
    total: pullRequests.length,
    timeZone,
  };
}
