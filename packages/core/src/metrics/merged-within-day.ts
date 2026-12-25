import { workingDayHours, type WorkSchedule } from '../calendar/work-schedule.js';
import type { PullRequestActivity } from '../source/pull-request-source.js';
import { totalReviewHours } from './review-time.js';

const DECIMALS = 100;

export function mergedWithinDayCount(pullRequests: PullRequestActivity[], schedule?: WorkSchedule): number {
  const limit = workingDayHours(schedule);
  return pullRequests.filter((pullRequest) => totalReviewHours(pullRequest, schedule) <= limit).length;
}

export function dayLimitText(schedule?: WorkSchedule): string {
  const hours = Math.round(workingDayHours(schedule) * DECIMALS) / DECIMALS;
  return schedule ? `one working day (${hours} hours of working time)` : `${hours} hours`;
}
