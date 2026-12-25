import { UsageError } from '../errors.js';
import type { WorkSchedule } from './work-schedule.js';
import type { DateRange } from './date-range.js';
import { checkWorkingDays, fittedPeriod, type Bucketing } from './periods.js';
import { DAY_PERIOD_MAX_MONTHS, exceedsDayPeriodLimit, parsePeriod, resolveRange, validDate } from './range.js';
import { defaultSprintStart, requireSprint, type Sprint } from './sprint.js';
import { calendarDateOf, calendarZoneOf } from './time-zone.js';

export interface PeriodRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  fitPeriod?: boolean | undefined;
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
  const asked = parsePeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const today = calendarDateOf(now, timeZone);
  if (asked === 'sprint') requireSprint(request.sprint);
  const range = resolveRange(asked, request.since ?? sprintSince(request, today), request.until, today);
  const calendar = { range, workSchedule: request.workSchedule, sprint: request.sprint };
  const period = request.fitPeriod ? fittedPeriod({ ...calendar, period: asked }) : asked;
  if (capDayPeriod && period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const bucketing = { ...calendar, period };
  checkWorkingDays(bucketing);
  return { range, bucketing, today, timeZone };
}
