import { UsageError } from '../errors.js';
import type { WorkSchedule } from '../metrics/work-schedule.js';
import type { DateRange } from './date-range.js';
import { checkWorkingDays, type Bucketing } from './periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, parsePeriod, resolveRange, validDate } from './range.js';
import { defaultSprintStart, requireSprint, type Sprint } from './sprint.js';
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
  const period = parsePeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const today = calendarDateOf(now, timeZone);
  if (period === 'sprint') requireSprint(request.sprint);
  const range = resolveRange(period, request.since ?? sprintSince(request, today), request.until, today);
  if (capDayPeriod && period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const bucketing = { period, range, workSchedule: request.workSchedule, sprint: request.sprint };
  checkWorkingDays(bucketing);
  return { range, bucketing, today, timeZone };
}
