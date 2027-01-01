import type { WorkingCalendar } from '@fluxion/insight';
import type { PullRequestActivity } from '#src/domain/source/pull-request-source.ts';
import { totalReviewHours } from '#src/domain/metrics/review-time.ts';

const HUNDREDTHS = 100;

export function mergedWithinDayCount(pullRequests: PullRequestActivity[], calendar: WorkingCalendar): number {
  return pullRequests.filter((pullRequest) => totalReviewHours(pullRequest, calendar) <= calendar.dayHours).length;
}

export function dayLimitText({ schedule, dayHours }: WorkingCalendar): string {
  const hours = Math.round(dayHours * HUNDREDTHS) / HUNDREDTHS;
  const limit = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return schedule ? `one working day (${limit} of working time)` : limit;
}
