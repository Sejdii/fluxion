import type { DateRange, ReadWindow } from './pull-request-source.js';

export function overlapOf(range: DateRange, window: ReadWindow): DateRange | null {
  const since = window.since !== undefined && window.since > range.since ? window.since : range.since;
  const until = window.until !== undefined && window.until < range.until ? window.until : range.until;
  return since <= until ? { since, until } : null;
}
