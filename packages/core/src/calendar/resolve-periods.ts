import { UsageError } from '../errors.js';
import type { WorkSchedule } from '../metrics/work-schedule.js';
import type { DateRange } from './date-range.js';
import { checkPeriod, checkWorkingDays, type Bucketing } from './periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, resolveRange } from './range.js';
import { calendarDateOf, calendarZoneOf } from './time-zone.js';

export interface PeriodRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

export interface ResolvedPeriods {
  range: DateRange;
  bucketing: Bucketing;
  today: string;
  timeZone: string;
}

export function resolvePeriods(request: PeriodRequest, now: Date, capDayPeriod: boolean): ResolvedPeriods {
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const today = calendarDateOf(now, timeZone);
  const range = resolveRange(request.period, request.since, request.until, today);
  if (capDayPeriod && request.period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const bucketing = { period: request.period, range, workSchedule: request.workSchedule };
  checkWorkingDays(bucketing);
  return { range, bucketing, today, timeZone };
}
