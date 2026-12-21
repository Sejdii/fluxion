import { UsageError } from '../errors.js';
import type { WorkSchedule } from '../metrics/work-schedule.js';
import type { DateRange } from './date-range.js';
import { checkPeriod, checkWorkingDays, type Bucketing } from './periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, resolveRange, validDate } from './range.js';
import { NO_SPRINT_MESSAGE, defaultSprintStart, type Sprint } from './sprint.js';
import { calendarDateOf, calendarZoneOf } from './time-zone.js';

export interface PeriodRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
}

export interface ResolvedPeriods {
  range: DateRange;
  bucketing: Bucketing;
  today: string;
  timeZone: string;
}

function sprintSince({ period, sprint, until }: PeriodRequest, today: string): string | undefined {
  return period === 'sprint' && sprint ? defaultSprintStart(sprint, validDate(until ?? today)) : undefined;
}

export function resolvePeriods(request: PeriodRequest, now: Date, capDayPeriod: boolean): ResolvedPeriods {
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const today = calendarDateOf(now, timeZone);
  if (request.period === 'sprint' && !request.sprint) throw new UsageError(NO_SPRINT_MESSAGE);
  const range = resolveRange(request.period, request.since ?? sprintSince(request, today), request.until, today);
  if (capDayPeriod && request.period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const bucketing = { period: request.period, range, workSchedule: request.workSchedule, sprint: request.sprint };
  checkWorkingDays(bucketing);
  return { range, bucketing, today, timeZone };
}
