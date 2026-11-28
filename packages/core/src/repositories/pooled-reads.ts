import type { DateRange } from '../calendar/date-range.js';
import { namingFailures, type LocationRead, type RepositoryHistory } from './migration.js';
import type { PullRequestActivity, PullRequestSource } from '../source/pull-request-source.js';
import { overlapOf } from '../calendar/read-window.js';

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

export async function pooledPullRequests(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const perRead = await fromEachReadableRead(histories, range, (read, readable) =>
    source.mergedPullRequests(read.location, readable, (month) => onMonthFetched?.(read, month), read.window),
  );
  return perRead.flat();
}

export async function countMergedAcross(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange): Promise<number> {
  const counts = await fromEachReadableRead(histories, range, (read, readable) => source.countMergedPullRequests(read.location, readable));
  return counts.reduce((sum, count) => sum + count, 0);
}
