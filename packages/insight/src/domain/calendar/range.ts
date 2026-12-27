import { UsageError } from '#src/domain/errors.ts';
import { DAY_MS, isoDate } from '#src/domain/calendar/dates.ts';
import { isValidDate } from '#src/domain/calendar/sprint.ts';
import type { DateRange } from '#src/domain/calendar/date-range.ts';

export const DEFAULT_RANGE_DAYS = 90;
export const DAILY_RANGE_DAYS = 30;
export const MONTHLY_RANGE_MONTHS = 12;
export const YEARLY_RANGE_YEARS = 4;
export const DAY_PERIOD_MAX_MONTHS = 12;
export const MIN_TREND_PERIODS = 6;
export const EARLIEST_DATE = '2008-01-01';
export const OVERALL_LABEL = 'overall';
export const PERIODS = ['daily', 'weekly', 'monthly', 'yearly', 'sprint', OVERALL_LABEL] as const;
export type QueryPeriod = (typeof PERIODS)[number];
export type Period = Exclude<QueryPeriod, typeof OVERALL_LABEL>;

export class ReversedRangeError extends UsageError {
  constructor(
    readonly firstDay: string,
    readonly lastDay: string,
  ) {
    super(`The first day ${firstDay} is after the last day ${lastDay}`);
  }
}

export function parsePeriod(period: string): QueryPeriod {
  const known = PERIODS.find((candidate) => candidate === period);
  if (!known) throw new UsageError(`Unsupported period "${period}". Allowed: ${PERIODS.join(', ')}`);
  return known;
}

export function validDate(text: string): string {
  if (!isValidDate(text)) throw new UsageError(`Invalid date "${text}". Use YYYY-MM-DD`);
  return text;
}

function daysBefore(end: Date, days: number): string {
  return isoDate(new Date(end.getTime() - (days - 1) * DAY_MS));
}

const defaultSpan = (end: Date): string => daysBefore(end, DEFAULT_RANGE_DAYS);

const DEFAULT_STARTS: Record<QueryPeriod, (end: Date) => string> = {
  daily: (end) => daysBefore(end, DAILY_RANGE_DAYS),
  weekly: defaultSpan,
  monthly: (end) =>
    isoDate(new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (MONTHLY_RANGE_MONTHS - 1), 1))),
  yearly: (end) => isoDate(new Date(Date.UTC(end.getUTCFullYear() - (YEARLY_RANGE_YEARS - 1), 0, 1))),
  sprint: defaultSpan,
  overall: () => EARLIEST_DATE,
};

export function resolveRange(
  period: QueryPeriod,
  since: string | undefined,
  until: string | undefined,
  today: string,
): DateRange {
  const end = validDate(until ?? today);
  const start = validDate(since ?? DEFAULT_STARTS[period](new Date(`${end}T00:00:00Z`)));
  if (start > end) throw new ReversedRangeError(start, end);
  return { since: start, until: end };
}

export function exceedsDayPeriodLimit(range: DateRange): boolean {
  const start = new Date(`${range.since}T00:00:00Z`);
  const limit = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + DAY_PERIOD_MAX_MONTHS, start.getUTCDate()),
  );
  return isoDate(limit) <= range.until;
}
