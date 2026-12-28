import {
  calendarZoneOf,
  clockAt,
  isoDateOf,
  isLowSample,
  MONDAY_FIRST,
  weekdayOf,
  type Coverage,
  type Weekday,
} from '@fluxion/insight';
import { medianP90Of, type MedianP90 } from '#src/domain/metrics/median-p90.ts';
import type { Sample } from '#src/domain/metrics/pull-request-summary.ts';
import type { Measurement, PullRequestMeasure } from '#src/domain/metrics/measurement.ts';
import { readyForReviewAt } from '#src/domain/metrics/review-time.ts';

export interface WeekdayValues extends MedianP90 {
  weekday: Weekday;
  n: number;
  lowSample?: true;
}

export interface WeekdayBreakdown extends Coverage {
  n: number;
  days: WeekdayValues[];
  nonWorking?: number;
}

function weekdayValuesOf(weekday: Weekday, values: number[]): WeekdayValues {
  return {
    weekday,
    n: values.length,
    ...medianP90Of(values),
    ...(isLowSample(values.length) ? { lowSample: true as const } : {}),
  };
}

export function weekdayBreakdownOf(
  measure: PullRequestMeasure,
  { pullRequests, coverage }: Sample,
  measurement: Measurement,
): WeekdayBreakdown {
  const { calendar } = measurement;
  const { schedule } = calendar;
  const timeZone = calendarZoneOf(schedule);
  const dated = pullRequests.map((pullRequest) => ({
    pullRequest,
    date: clockAt(Date.parse(readyForReviewAt(pullRequest)), timeZone).date,
  }));
  const working = dated.filter(({ date }) => calendar.isWorkingDate(isoDateOf(date)));
  const weekdays = MONDAY_FIRST.filter((weekday) => !schedule || schedule.days.includes(weekday));
  const days = weekdays.map((weekday) => {
    const onDay = working.filter(({ date }) => weekdayOf(date) === weekday);
    return weekdayValuesOf(
      weekday,
      onDay.map(({ pullRequest }) => measure(pullRequest, measurement)),
    );
  });
  const nonWorking = schedule ? { nonWorking: dated.length - working.length } : {};
  return { n: pullRequests.length, days, ...nonWorking, ...coverage };
}
