import type { DateRange } from './date-range.js';

const DATE_LENGTH = 10;

export function mergedWithin(range: DateRange): (pullRequest: { mergedAt: string }) => boolean {
  return ({ mergedAt }) => {
    const mergeDate = mergedAt.slice(0, DATE_LENGTH);
    return mergeDate >= range.since && mergeDate <= range.until;
  };
}
