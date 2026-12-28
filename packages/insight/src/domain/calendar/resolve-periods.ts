import { UsageError } from '#src/domain/errors.ts';
import type { WorkingCalendar } from '#src/domain/calendar/working-calendar.ts';
import type { DateRange } from '#src/domain/calendar/date-range.ts';
import { checkWorkingDays, fittedPeriod, type Bucketing } from '#src/domain/calendar/periods.ts';
import {
  DAY_PERIOD_MAX_MONTHS,
  exceedsDayPeriodLimit,
  parsePeriod,
  resolveRange,
  validDate,
} from '#src/domain/calendar/range.ts';
import { defaultSprintStart, requireSprint, type Sprint } from '#src/domain/calendar/sprint.ts';
import { calendarDateOf, calendarZoneOf } from '#src/domain/calendar/time-zone.ts';

export interface PeriodRequest {
  period: string;
  since?: string | undefined;
  until?: string | undefined;
  calendar: WorkingCalendar;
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
  const timeZone = calendarZoneOf(request.calendar.schedule);
  const today = calendarDateOf(now, timeZone);
  if (asked === 'sprint') requireSprint(request.sprint);
  const range = resolveRange(asked, request.since ?? sprintSince(request, today), request.until, today);
  const dated = { range, calendar: request.calendar, sprint: request.sprint };
  const period = request.fitPeriod ? fittedPeriod({ ...dated, period: asked }) : asked;
  if (capDayPeriod && period === 'daily' && exceedsDayPeriodLimit(range)) {
    throw new UsageError(`The day period needs a range of at most ${DAY_PERIOD_MAX_MONTHS} months`);
  }
  const bucketing = { ...dated, period };
  checkWorkingDays(bucketing);
  return { range, bucketing, today, timeZone };
}
