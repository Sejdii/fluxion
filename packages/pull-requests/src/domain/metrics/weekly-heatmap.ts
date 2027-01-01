import {
  clockAt,
  MINUTES_PER_HOUR,
  UTC,
  isoDateOf,
  weekdayOf,
  type WorkingCalendar,
  workingMinutesOf,
  type Weekday,
  weekdaysOf,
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
  outsideHours?: true;
}

export interface WeeklyHeatmap {
  merged: WeeklyHeatmapView;
  readyForReview: WeeklyHeatmapView;
}

type MomentOf = (pullRequest: PullRequestActivity) => string;

interface MinuteRange {
  opens: number;
  closes: number;
}

interface HeatmapWindow {
  weekdays: readonly Weekday[];
  calendar: WorkingCalendar;
  shown: MinuteRange;
  workingHours: MinuteRange;
  timeZone: string;
}

const WHOLE_DAY = { opens: 0, closes: MINUTES_PER_DAY };

function windowOf(calendar: WorkingCalendar): HeatmapWindow {
  const { schedule } = calendar;
  const weekdays = weekdaysOf(schedule);
  if (!schedule) return { weekdays, calendar, shown: WHOLE_DAY, workingHours: WHOLE_DAY, timeZone: UTC };
  const workingHours = workingMinutesOf(schedule);
  const shown = schedule.outsideHours ? WHOLE_DAY : workingHours;
  return { weekdays, calendar, shown, workingHours, timeZone: schedule.timeZone };
}

function hoursOf({ shown: { opens, closes } }: HeatmapWindow): number[] {
  const first = Math.floor(opens / MINUTES_PER_HOUR);
  const last = Math.ceil(closes / MINUTES_PER_HOUR) - 1;
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
}

function isPartial(hour: number, { workingHours: { opens, closes } }: HeatmapWindow): boolean {
  const from = hour * MINUTES_PER_HOUR;
  const to = from + MINUTES_PER_HOUR;
  const overlapsWorkingHours = from < closes && to > opens;
  return overlapsWorkingHours && (from < opens || to > closes);
}

function isCounted(instant: number, date: string, { calendar }: HeatmapWindow): boolean {
  return calendar.countedTimeOf(date).some(({ from, to }) => instant >= from && instant < to);
}

function viewOf(pullRequests: PullRequestActivity[], moment: MomentOf, window: HeatmapWindow): WeeklyHeatmapView {
  const hours = hoursOf(window);
  const counts = window.weekdays.map(() => hours.map(() => 0));
  let outside = 0;
  for (const pullRequest of pullRequests) {
    const instant = Date.parse(moment(pullRequest));
    const reading = clockAt(instant, window.timeZone);
    if (!isCounted(instant, isoDateOf(reading.date), window)) {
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
    ...(window.calendar.schedule?.outsideHours ? { outsideHours: true as const } : {}),
  };
}

export function weeklyHeatmapOf(pullRequests: PullRequestActivity[], calendar: WorkingCalendar): WeeklyHeatmap {
  const window = windowOf(calendar);
  return {
    merged: viewOf(pullRequests, (pullRequest) => pullRequest.mergedAt, window),
    readyForReview: viewOf(pullRequests, readyForReviewAt, window),
  };
}
