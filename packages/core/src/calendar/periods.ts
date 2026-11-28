import { UsageError } from '../errors.js';
import { PERIODS } from './range.js';
import { dayBefore, isoDate } from './dates.js';
import type { DateRange } from './date-range.js';
import { overlapOf } from './read-window.js';

export function checkPeriod(period: string): void {
  if (!(PERIODS as readonly string[]).includes(period)) {
    throw new UsageError(`Unsupported period "${period}". Allowed: ${PERIODS.join(', ')}`);
  }
}

export const OVERALL_LABEL = 'overall';

interface HasMergeDate {
  mergedAt: string;
}

export interface PeriodBucket<T extends HasMergeDate> {
  label: string;
  pullRequests: T[];
  span: DateRange;
  inProgress: boolean;
}

type Calendar = Exclude<(typeof PERIODS)[number], typeof OVERALL_LABEL>;

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;
const MONDAY_OFFSET = 6;

function utcDay(date: string): Date {
  return new Date(`${date.slice(0, 10)}T00:00:00Z`);
}

function startOf(calendar: Calendar, day: Date): Date {
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth();
  if (calendar === 'yearly') return new Date(Date.UTC(year, 0, 1));
  if (calendar === 'monthly') return new Date(Date.UTC(year, month, 1));
  if (calendar === 'weekly') return new Date(day.getTime() - ((day.getUTCDay() + MONDAY_OFFSET) % DAYS_PER_WEEK) * DAY_MS);
  return day;
}

function nextStart(calendar: Calendar, start: Date): Date {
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

function calendarBuckets<T extends HasMergeDate>(calendar: Calendar, range: DateRange, pullRequests: T[], today: Date): PeriodBucket<T>[] {
  const buckets: PeriodBucket<T>[] = [];
  const last = utcDay(range.until);
  for (let start = startOf(calendar, utcDay(range.since)); start <= last; start = nextStart(calendar, start)) {
    const label = labelOf(calendar, start);
    const inPeriod = pullRequests.filter((pr) => labelOf(calendar, startOf(calendar, utcDay(pr.mergedAt))) === label);
    const end = nextStart(calendar, start);
    const span = overlapOf(range, { since: isoDate(start), until: dayBefore(isoDate(end)) }) as DateRange;
    buckets.push({ label, pullRequests: inPeriod, span, inProgress: end > today });
  }
  return buckets;
}

export function bucketsOf<T extends HasMergeDate>(period: string, range: DateRange, pullRequests: T[], now: Date): PeriodBucket<T>[] {
  if (period === OVERALL_LABEL) return [{ label: OVERALL_LABEL, pullRequests, span: range, inProgress: false }];
  return calendarBuckets(period as Calendar, range, pullRequests, utcDay(now.toISOString()));
}
