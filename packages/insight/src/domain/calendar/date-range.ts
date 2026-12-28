export interface DateRange {
  since: string;
  until: string;
}

export interface InstantRange {
  first: string;
  last: string;
}

export function overlapOf(range: DateRange, window: Partial<DateRange>): DateRange | undefined {
  const since = window.since !== undefined && window.since > range.since ? window.since : range.since;
  const until = window.until !== undefined && window.until < range.until ? window.until : range.until;
  return since <= until ? { since, until } : undefined;
}
