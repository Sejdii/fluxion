import type { ReadMonthListener } from '../../repositories/pooled-reads.js';
import type { LocationRead, RepositoryHistory } from '../../repositories/migration.js';
import { monthChunks } from '../../calendar/month-chunks.js';
import { repositoryKey } from '../../source/pull-request-source.js';
import type { DateRange } from '../../calendar/date-range.js';
import { overlapOf } from '../../calendar/read-window.js';

export interface DashboardProgress {
  fetchedMonths: number;
  totalMonths: number;
}

export type ProgressListener = (progress: DashboardProgress) => void;

type KeysByMonth = Map<string, Set<string>>;

function readKey({ location, window }: LocationRead): string {
  return `${repositoryKey(location)}|${window.since ?? ''}..${window.until ?? ''}`;
}

function addKey(byMonth: KeysByMonth, month: DateRange, read: LocationRead): Set<string> {
  const keys = (byMonth.get(month.since) ?? new Set<string>()).add(readKey(read));
  byMonth.set(month.since, keys);
  return keys;
}

function expectedReads(ranges: DateRange[], histories: RepositoryHistory[]): KeysByMonth {
  const expected: KeysByMonth = new Map();
  const reads = histories.flatMap((history) => history.reads);
  ranges.forEach((range) =>
    reads.forEach((read) => {
      const readable = overlapOf(range, read.window);
      if (readable) monthChunks(readable).forEach((month) => addKey(expected, month, read));
    }),
  );
  return expected;
}

export function trackMonths(ranges: DateRange[], histories: RepositoryHistory[], listener: ProgressListener): ReadMonthListener {
  const expected = expectedReads(ranges, histories);
  const fetched: KeysByMonth = new Map();
  const isComplete = (month: string): boolean => fetched.get(month)?.size === expected.get(month)?.size;
  const report = (): void => listener({ fetchedMonths: [...fetched.keys()].filter(isComplete).length, totalMonths: expected.size });
  report();
  return (read, month) => {
    if (fetched.get(month.since)?.has(readKey(read))) return;
    addKey(fetched, month, read);
    if (isComplete(month.since)) report();
  };
}
