import {
  calendarZoneOf,
  clockAt,
  isoDateOf,
  isLowSample,
  MONDAY_FIRST,
  summarize,
  weekdayOf,
  workingCalendarOf,
  type Coverage,
  type Weekday,
} from '@fluxion/insight';
import type { DistributionMeasure } from '#src/domain/metrics/distribution.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import { readyForReviewAt } from '#src/domain/metrics/review-time.ts';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';

export interface WeekdayDurations {
  weekday: Weekday;
  n: number;
  median?: number;
  p90?: number;
  lowSample?: true;
}

export interface WeekdayBreakdown extends Coverage {
  n: number;
  days: WeekdayDurations[];
  nonWorking?: number;
}

export interface WeekdaySample {
  pullRequests: PullRequestActivity[];
  coverage: Coverage;
}

function durationsOf(weekday: Weekday, hours: number[]): WeekdayDurations {
  const median = summarize(hours, 'median');
  const p90 = summarize(hours, 'p90');
  return {
    weekday,
    n: hours.length,
    ...(median === undefined ? {} : { median }),
    ...(p90 === undefined ? {} : { p90 }),
    ...(isLowSample(hours.length) ? { lowSample: true as const } : {}),
  };
}

export function weekdayBreakdownOf(
  measure: DistributionMeasure,
  { pullRequests, coverage }: WeekdaySample,
  measurement: Measurement,
): WeekdayBreakdown {
  const { schedule } = measurement;
  const calendar = workingCalendarOf(schedule);
  const timeZone = calendarZoneOf(schedule);
  const dated = pullRequests.map((pullRequest) => ({
    pullRequest,
    date: clockAt(Date.parse(readyForReviewAt(pullRequest)), timeZone).date,
  }));
  const working = dated.filter(({ date }) => calendar.isWorkingDate(isoDateOf(date)));
  const weekdays = MONDAY_FIRST.filter((weekday) => !schedule || schedule.days.includes(weekday));
  const days = weekdays.map((weekday) => {
    const onDay = working.filter(({ date }) => weekdayOf(date) === weekday);
    return durationsOf(
      weekday,
      onDay.map(({ pullRequest }) => measure(pullRequest, measurement)),
    );
  });
  const nonWorking = schedule ? { nonWorking: dated.length - working.length } : {};
  return { n: pullRequests.length, days, ...nonWorking, ...coverage };
}
