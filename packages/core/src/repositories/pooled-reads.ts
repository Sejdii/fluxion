import type { DateRange } from '../calendar/date-range.js';
import { namingFailures, type LocationRead, type RepositoryHistory } from './migration.js';
import type { PullRequestActivity, PullRequestSource } from '../source/pull-request-source.js';
import { overlapOf } from '../calendar/read-window.js';
import { mergedWithin } from '../calendar/merged-within.js';
import { monthChunks } from '../calendar/month-chunks.js';

export type ReadMonthListener = (read: LocationRead, month: DateRange) => void;

interface ReadableRead {
  history: RepositoryHistory;
  read: LocationRead;
  readable: DateRange;
}

function readableReads(histories: RepositoryHistory[], range: DateRange): ReadableRead[] {
  return histories.flatMap((history) =>
    history.reads.flatMap((read) => {
      const readable = overlapOf(range, read.window);
      return readable ? [{ history, read, readable }] : [];
    }),
  );
}

function fromEachReadableRead<T>(histories: RepositoryHistory[], range: DateRange, task: (read: LocationRead, readable: DateRange) => Promise<T>): Promise<T[]> {
  return Promise.all(readableReads(histories, range).map(async ({ history, read, readable }) => namingFailures(history, read, () => task(read, readable))));
}

function fromExport(exported: PullRequestActivity[], readable: DateRange, onMonthRead: (month: DateRange) => void): Promise<PullRequestActivity[]> {
  monthChunks(readable).forEach(onMonthRead);
  return Promise.resolve(exported.filter(mergedWithin(readable)));
}

export async function pooledPullRequests(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const perRead = await fromEachReadableRead(histories, range, (read, readable) => {
    const onMonthRead = (month: DateRange) => onMonthFetched?.(read, month);
    return read.exported ? fromExport(read.exported, readable, onMonthRead) : source.mergedPullRequests(read.location, readable, onMonthRead, read.window);
  });
  return perRead.flat();
}

export async function countMergedAcross(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange): Promise<number> {
  const counts = await fromEachReadableRead(histories, range, (read, readable) =>
    read.exported ? Promise.resolve(read.exported.filter(mergedWithin(readable)).length) : source.countMergedPullRequests(read.location, readable),
  );
  return counts.reduce((sum, count) => sum + count, 0);
}
