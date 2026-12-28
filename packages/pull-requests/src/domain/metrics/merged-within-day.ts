import { workingDayHours, type WorkingCalendar, type WorkSchedule } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { totalReviewHours } from '#src/domain/metrics/review-time.ts';

const HUNDREDTHS = 100;

export function mergedWithinDayCount(pullRequests: PullRequestActivity[], calendar: WorkingCalendar): number {
  const limit = workingDayHours(calendar.schedule);
  return pullRequests.filter((pullRequest) => totalReviewHours(pullRequest, calendar) <= limit).length;
}

export function dayLimitText(schedule?: WorkSchedule): string {
  const hours = Math.round(workingDayHours(schedule) * HUNDREDTHS) / HUNDREDTHS;
  const limit = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return schedule ? `one working day (${limit} of working time)` : limit;
}
