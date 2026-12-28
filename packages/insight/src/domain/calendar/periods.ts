import { UsageError } from '#src/domain/errors.ts';
import { MIN_TREND_PERIODS, OVERALL_LABEL, type Period, type QueryPeriod } from '#src/domain/calendar/range.ts';
import { DAY_MS, dayBefore, isoDate, utcDay } from '#src/domain/calendar/dates.ts';
import { overlapOf, type DateRange } from '#src/domain/calendar/date-range.ts';
import { workingCalendarOf } from '#src/domain/calendar/working-calendar.ts';
import type { WorkSchedule } from '#src/domain/calendar/work-schedule.ts';
import { nextSprintStart, requireSprint, sprintStartOn, type Sprint } from '#src/domain/calendar/sprint.ts';
import { calendarDateOf, calendarZoneOf } from '#src/domain/calendar/time-zone.ts';

export interface Bucketing {
  period: QueryPeriod;
  range: DateRange;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
}

type CalendarBucketing = Bucketing & { period: Period };

export interface PeriodBucket<T> {
  label: string;
  items: T[];
  span: DateRange;
  covers: DateRange;
  inProgress: boolean;
  whole: boolean;
}

const DAYS_PER_WEEK = 7;
const MONDAY_OFFSET = 6;

interface Calendar {
  startOf(day: Date, sprint: Sprint | undefined): Date;
  nextStart(start: Date, sprint: Sprint | undefined): Date;
  labelOf(start: Date): string;
}

function daysAfter(start: Date, days: number): Date {
  return new Date(start.getTime() + days * DAY_MS);
}

function dateLabel(start: Date): string {
  return start.toISOString().slice(0, 10);
}

const CALENDARS: Record<Period, Calendar> = {
  daily: {
    startOf: (day) => day,
    nextStart: (start) => daysAfter(start, 1),
    labelOf: dateLabel,
  },
  weekly: {
    startOf: (day) => daysAfter(day, -((day.getUTCDay() + MONDAY_OFFSET) % DAYS_PER_WEEK)),
    nextStart: (start) => daysAfter(start, DAYS_PER_WEEK),
    labelOf: dateLabel,
  },
  monthly: {
    startOf: (day) => new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1)),
    nextStart: (start) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)),
    labelOf: (start) => start.toISOString().slice(0, 7),
  },
  yearly: {
    startOf: (day) => new Date(Date.UTC(day.getUTCFullYear(), 0, 1)),
    nextStart: (start) => new Date(Date.UTC(start.getUTCFullYear() + 1, 0, 1)),
    labelOf: (start) => start.toISOString().slice(0, 4),
  },
  sprint: {
    startOf: (day, sprint) => sprintStartOn(requireSprint(sprint), day),
    nextStart: (start, sprint) => nextSprintStart(requireSprint(sprint), start),
    labelOf: dateLabel,
  },
};

function startsOf(period: Period, range: DateRange, sprint: Sprint | undefined): Date[] {
  const { startOf, nextStart } = CALENDARS[period];
  const starts: Date[] = [];
  const last = utcDay(range.until);
  for (let start = startOf(utcDay(range.since), sprint); start <= last; start = nextStart(start, sprint))
    starts.push(start);
  return starts;
}

function rowStartsOf({ period, range, workSchedule, sprint }: CalendarBucketing): Date[] {
  const starts = startsOf(period, range, sprint);
  if (period !== 'daily') return starts;
  const calendar = workingCalendarOf(workSchedule);
  return starts.filter((day) => calendar.isWorkingDate(isoDate(day)));
}

const FINER_PERIODS: Partial<Record<QueryPeriod, Period>> = { yearly: 'monthly', monthly: 'weekly', weekly: 'daily' };

export function fittedPeriod(bucketing: Bucketing): QueryPeriod {
  const { period } = bucketing;
  const finer = FINER_PERIODS[period];
  if (!finer || rowStartsOf({ ...bucketing, period: period as Period }).length >= MIN_TREND_PERIODS) return period;
  const stepped = { ...bucketing, period: finer };
  return rowStartsOf(stepped).length === 0 ? period : fittedPeriod(stepped);
}

export function checkWorkingDays(bucketing: Bucketing): void {
  const { period } = bucketing;
  if (period !== OVERALL_LABEL && rowStartsOf({ ...bucketing, period }).length === 0) {
    throw new UsageError('The day period needs a range with at least one working day');
  }
}

function calendarBuckets<T>(
  bucketing: CalendarBucketing,
  items: T[],
  now: Date,
  instantOf: (item: T) => string,
): PeriodBucket<T>[] {
  const timeZone = calendarZoneOf(bucketing.workSchedule);
  const dayOf = (instant: string | Date): Date => utcDay(calendarDateOf(instant, timeZone));
  const today = dayOf(now);
  const { nextStart, labelOf } = CALENDARS[bucketing.period];
  const starts = rowStartsOf(bucketing);
  const rowStartOf = (item: T): Date | undefined => {
    const day = dayOf(instantOf(item));
    return starts.findLast((start) => start <= day) ?? starts[0];
  };
  const assigned = items.map((item) => ({ item, rowStart: rowStartOf(item) }));
  return starts.map((start, index) => {
    const inPeriod = assigned.filter(({ rowStart }) => rowStart === start).map(({ item }) => item);
    const end = nextStart(start, bucketing.sprint);
    const span = overlapOf(bucketing.range, { since: isoDate(start), until: dayBefore(isoDate(end)) }) as DateRange;
    const whole = span.since === isoDate(start) && span.until === dayBefore(isoDate(end));
    const next = starts[index + 1];
    const covers = {
      since: index === 0 ? bucketing.range.since : span.since,
      until: next ? dayBefore(isoDate(next)) : bucketing.range.until,
    };
    return { label: labelOf(start), items: inPeriod, span, covers, inProgress: end > today, whole };
  });
}

export function bucketsOf<T>(
  bucketing: Bucketing,
  items: T[],
  now: Date,
  instantOf: (item: T) => string,
): PeriodBucket<T>[] {
  const { period } = bucketing;
  if (period === OVERALL_LABEL) {
    const { range } = bucketing;
    return [{ label: OVERALL_LABEL, items, span: range, covers: range, inProgress: false, whole: true }];
  }
  return calendarBuckets({ ...bucketing, period }, items, now, instantOf);
}
