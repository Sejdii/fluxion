import {
  clockAt,
  MINUTES_PER_HOUR,
  UTC,
  type ClockReading,
  MONDAY_FIRST,
  isoDateOf,
  weekdayOf,
  workingCalendarOf,
  type WorkingCalendar,
  workingMinutesOf,
  type Weekday,
  type WorkSchedule,
} from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { readyForReviewAt } from '#src/domain/metrics/review-time.ts';

const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

export interface WeeklyHeatmapView {
  weekdays: Weekday[];
  hours: number[];
  partialHours: number[];
  counts: number[][];
  outside: number;
  total: number;
  timeZone: string;
}

export interface WeeklyHeatmap {
  merged: WeeklyHeatmapView;
  readyForReview: WeeklyHeatmapView;
}

type MomentOf = (pullRequest: PullRequestActivity) => string;

interface WorkingWindow {
  weekdays: readonly Weekday[];
  calendar: WorkingCalendar;
  opens: number;
  closes: number;
  timeZone: string;
}

function windowOf(schedule: WorkSchedule | undefined): WorkingWindow {
  const calendar = workingCalendarOf(schedule);
  if (!schedule) return { weekdays: MONDAY_FIRST, calendar, opens: 0, closes: MINUTES_PER_DAY, timeZone: UTC };
  return { weekdays: schedule.days, calendar, ...workingMinutesOf(schedule), timeZone: schedule.timeZone };
}

function hoursOf({ opens, closes }: WorkingWindow): number[] {
  const first = Math.floor(opens / MINUTES_PER_HOUR);
  const last = Math.ceil(closes / MINUTES_PER_HOUR) - 1;
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
}

function isPartial(hour: number, { opens, closes }: WorkingWindow): boolean {
  return hour * MINUTES_PER_HOUR < opens || (hour + 1) * MINUTES_PER_HOUR > closes;
}

function isInside({ date, minuteOfDay }: ClockReading, window: WorkingWindow): boolean {
  return window.calendar.isWorkingDate(isoDateOf(date)) && minuteOfDay >= window.opens && minuteOfDay < window.closes;
}

function viewOf(pullRequests: PullRequestActivity[], moment: MomentOf, window: WorkingWindow): WeeklyHeatmapView {
  const hours = hoursOf(window);
  const counts = window.weekdays.map(() => hours.map(() => 0));
  let outside = 0;
  for (const pullRequest of pullRequests) {
    const reading = clockAt(Date.parse(moment(pullRequest)), window.timeZone);
    if (!isInside(reading, window)) {
      outside += 1;
      continue;
    }
    const row = counts[window.weekdays.indexOf(weekdayOf(reading.date))] as number[];
    const column = hours.indexOf(Math.floor(reading.minuteOfDay / MINUTES_PER_HOUR));
    row[column] = (row[column] as number) + 1;
  }
  return {
    weekdays: [...window.weekdays],
    hours,
    partialHours: hours.filter((hour) => isPartial(hour, window)),
    counts,
    outside,
    total: pullRequests.length,
    timeZone: window.timeZone,
  };
}

export function weeklyHeatmapOf(pullRequests: PullRequestActivity[], schedule?: WorkSchedule): WeeklyHeatmap {
  const window = windowOf(schedule);
  return {
    merged: viewOf(pullRequests, (pullRequest) => pullRequest.mergedAt, window),
    readyForReview: viewOf(pullRequests, readyForReviewAt, window),
  };
}
