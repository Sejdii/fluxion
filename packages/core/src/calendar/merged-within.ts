import { type DateRange, type InstantRange, calendarDateOf, UTC } from '@fluxion/insight';

export function mergedWithin(range: DateRange, timeZone = UTC): (pullRequest: { mergedAt: string }) => boolean {
  return ({ mergedAt }) => {
    const mergeDate = calendarDateOf(mergedAt, timeZone);
    return mergeDate >= range.since && mergeDate <= range.until;
  };
}

export function mergedBetween({ first, last }: InstantRange): (pullRequest: { mergedAt: string }) => boolean {
  const [from, to] = [Date.parse(first), Date.parse(last)];
  return ({ mergedAt }) => {
    const merged = Date.parse(mergedAt);
    return merged >= from && merged <= to;
  };
}
