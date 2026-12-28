import {
  calendarZoneOf,
  clockAt,
  isoDateOf,
  isLowSample,
  MONDAY_FIRST,
  weekdayOf,
  workingCalendarOf,
  type Coverage,
  type Weekday,
} from '@fluxion/insight';
import type { DistributionMeasure } from '#src/domain/metrics/distribution.ts';
import { durationSummaryOf, type DurationSummary } from '#src/domain/metrics/duration-summary.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';
import type { Measurement } from '#src/domain/metrics/measurement.ts';
import { readyForReviewAt } from '#src/domain/metrics/review-time.ts';

export interface WeekdayDurations extends DurationSummary {
  weekday: Weekday;
  n: number;
  lowSample?: true;
}

export interface WeekdayBreakdown extends Coverage {
  n: number;
  days: WeekdayDurations[];
  nonWorking?: number;
}

function weekdayDurationsOf(weekday: Weekday, hours: number[]): WeekdayDurations {
  return {
    weekday,
    n: hours.length,
    ...durationSummaryOf(hours),
    ...(isLowSample(hours.length) ? { lowSample: true as const } : {}),
  };
}

export function weekdayBreakdownOf(
  measure: DistributionMeasure,
  { pullRequests, coverage }: Sample,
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
    return weekdayDurationsOf(
      weekday,
      onDay.map(({ pullRequest }) => measure(pullRequest, measurement)),
    );
  });
  const nonWorking = schedule ? { nonWorking: dated.length - working.length } : {};
  return { n: pullRequests.length, days, ...nonWorking, ...coverage };
}
