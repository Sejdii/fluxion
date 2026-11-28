import type { DateRange } from '../calendar/date-range.js';
import { namingFailures, type LocationRead, type RepositoryHistory } from './migration.js';
import type { PullRequestActivity, PullRequestSource } from '../source/pull-request-source.js';
import { overlapOf } from '../calendar/read-window.js';

export type ReadMonthListener = (read: LocationRead, month: DateRange) => void;

interface ReadTarget {
  history: RepositoryHistory;
  read: LocationRead;
}

async function fetchRead(source: PullRequestSource, { history, read }: ReadTarget, range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const readable = overlapOf(range, read.window);
  if (!readable) return [];
  return namingFailures(history, read, () => source.mergedPullRequests(read.location, readable, (month) => onMonthFetched?.(read, month), read.window));
}

export async function pooledPullRequests(ports: { source: PullRequestSource; histories: RepositoryHistory[] }, range: DateRange, onMonthFetched?: ReadMonthListener): Promise<PullRequestActivity[]> {
  const reads = ports.histories.flatMap((history) => history.reads.map((read) => ({ history, read })));
  const perRead = await Promise.all(reads.map((target) => fetchRead(ports.source, target, range, onMonthFetched)));
  return perRead.flat();
}

export async function countMergedAcross(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange): Promise<number> {
  const counts = await Promise.all(
    histories.flatMap((history) =>
      history.reads.map(async (read) => {
        const readable = overlapOf(range, read.window);
        return readable ? namingFailures(history, read, () => source.countMergedPullRequests(read.location, readable)) : 0;
      }),
    ),
  );
  return counts.reduce((sum, count) => sum + count, 0);
}
