import {
  calendarDateOf,
  calendarZoneOf,
  countedDates,
  weekdayOfDate,
  weekdaysOf,
  type DateRange,
  type Weekday,
  type WorkingCalendar,
} from '@fluxion/insight';
import type { CommitActivity } from '#src/domain/git-history-source.ts';
import { dailyRate } from '#src/domain/metrics/daily-rate.ts';
import type { CommitCount } from '#src/domain/metrics/definitions/types.ts';

export interface WeekdayRate {
  weekday: Weekday;
  dayCount: number;
  total: number;
  dailyRate?: number;
}

export interface WeekdayRates {
  days: WeekdayRate[];
  nonWorking?: number;
}

export interface Span {
  range: DateRange;
  today: string;
  calendar: WorkingCalendar;
}

export function weekdayRatesOf(
  value: CommitCount,
  commits: CommitActivity[],
  { range, today, calendar }: Span,
): WeekdayRates {
  const timeZone = calendarZoneOf(calendar.schedule);
  const dated = commits.map((commit) => ({ commit, date: calendarDateOf(commit.committedAt, timeZone) }));
  const working = dated.filter(({ date }) => calendar.isWorkingDate(date));
  const nonWorking = dated.filter(({ date }) => !calendar.isWorkingDate(date));
  const dates = countedDates(range, today, calendar);
  const days = weekdaysOf(calendar.schedule).map((weekday) => {
    const dayCount = dates.filter((date) => weekdayOfDate(date) === weekday).length;
    const total = value(working.filter(({ date }) => weekdayOfDate(date) === weekday).map(({ commit }) => commit));
    const rate = dailyRate(total, dayCount);
    return { weekday, dayCount, total, ...(rate === undefined ? {} : { dailyRate: rate }) };
  });
  return { days, ...(calendar.schedule ? { nonWorking: value(nonWorking.map(({ commit }) => commit)) } : {}) };
}
