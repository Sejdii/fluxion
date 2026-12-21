import { UsageError } from '../errors.js';
import { PERIODS } from './range.js';
import { dayBefore, isoDate, utcDay } from './dates.js';
import type { DateRange } from './date-range.js';
import { overlapOf } from './read-window.js';
import { isWorkingWeekday, type WorkSchedule } from '../metrics/work-schedule.js';
import { nextSprintStart, sprintStartOn, type Sprint } from './sprint.js';
import { calendarDateOf, calendarZoneOf } from './time-zone.js';

export function checkPeriod(period: string): void {
  if (!(PERIODS as readonly string[]).includes(period)) {
    throw new UsageError(`Unsupported period "${period}". Allowed: ${PERIODS.join(', ')}`);
  }
}

export const OVERALL_LABEL = 'overall';

export interface Bucketing {
  period: string;
  range: DateRange;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
}

export interface PeriodBucket<T> {
  label: string;
  items: T[];
  span: DateRange;
  inProgress: boolean;
  whole: boolean;
}

type Calendar = Exclude<(typeof PERIODS)[number], typeof OVERALL_LABEL>;

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;
const MONDAY_OFFSET = 6;

function startOf(calendar: Calendar, day: Date, sprint: Sprint | undefined): Date {
  if (calendar === 'sprint' && sprint) return sprintStartOn(sprint, day);
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth();
  if (calendar === 'yearly') return new Date(Date.UTC(year, 0, 1));
  if (calendar === 'monthly') return new Date(Date.UTC(year, month, 1));
  if (calendar === 'weekly')
    return new Date(day.getTime() - ((day.getUTCDay() + MONDAY_OFFSET) % DAYS_PER_WEEK) * DAY_MS);
  return day;
}

function nextStart(calendar: Calendar, start: Date, sprint: Sprint | undefined): Date {
  if (calendar === 'sprint' && sprint) return nextSprintStart(sprint, start);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  if (calendar === 'yearly') return new Date(Date.UTC(year + 1, 0, 1));
  if (calendar === 'monthly') return new Date(Date.UTC(year, month + 1, 1));
  return new Date(start.getTime() + (calendar === 'weekly' ? DAYS_PER_WEEK : 1) * DAY_MS);
}

function labelOf(calendar: Calendar, start: Date): string {
  const iso = start.toISOString();
  if (calendar === 'yearly') return iso.slice(0, 4);
  return calendar === 'monthly' ? iso.slice(0, 7) : iso.slice(0, 10);
}

function startsOf(calendar: Calendar, range: DateRange, sprint: Sprint | undefined): Date[] {
  const starts: Date[] = [];
  const last = utcDay(range.until);
  for (
    let start = startOf(calendar, utcDay(range.since), sprint);
    start <= last;
    start = nextStart(calendar, start, sprint)
  )
    starts.push(start);
  return starts;
}

function rowStartsOf({ period, range, workSchedule, sprint }: Bucketing): Date[] {
  const starts = startsOf(period as Calendar, range, sprint);
  if (period !== 'daily' || !workSchedule) return starts;
  return starts.filter((day) => isWorkingWeekday(workSchedule, day));
}

export function checkWorkingDays(bucketing: Bucketing): void {
  if (bucketing.period !== OVERALL_LABEL && rowStartsOf(bucketing).length === 0) {
    throw new UsageError('The day period needs a range with at least one working day');
  }
}

function calendarBuckets<T>(
  bucketing: Bucketing,
  items: T[],
  now: Date,
  instantOf: (item: T) => string,
): PeriodBucket<T>[] {
  const timeZone = calendarZoneOf(bucketing.workSchedule);
  const dayOf = (instant: string | Date): Date => utcDay(calendarDateOf(instant, timeZone));
  const today = dayOf(now);
  const calendar = bucketing.period as Calendar;
  const starts = rowStartsOf(bucketing);
  const rowStartOf = (item: T): Date | undefined => {
    const day = dayOf(instantOf(item));
    return starts.findLast((start) => start <= day) ?? starts[0];
  };
  const assigned = items.map((item) => ({ item, rowStart: rowStartOf(item) }));
  return starts.map((start) => {
    const inPeriod = assigned.filter(({ rowStart }) => rowStart === start).map(({ item }) => item);
    const end = nextStart(calendar, start, bucketing.sprint);
    const span = overlapOf(bucketing.range, { since: isoDate(start), until: dayBefore(isoDate(end)) }) as DateRange;
    const whole = span.since === isoDate(start) && span.until === dayBefore(isoDate(end));
    return { label: labelOf(calendar, start), items: inPeriod, span, inProgress: end > today, whole };
  });
}

export function bucketsOf<T>(
  bucketing: Bucketing,
  items: T[],
  now: Date,
  instantOf: (item: T) => string,
): PeriodBucket<T>[] {
  if (bucketing.period === OVERALL_LABEL)
    return [{ label: OVERALL_LABEL, items, span: bucketing.range, inProgress: false, whole: true }];
  return calendarBuckets(bucketing, items, now, instantOf);
}
