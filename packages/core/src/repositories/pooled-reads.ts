import type { DateRange, InstantRange } from '../calendar/date-range.js';
import { calendarDateOf, instantsCovering, UTC } from '../calendar/time-zone.js';
import { namingFailures, type LocationRead, type RepositoryHistory } from './migration.js';
import type {
  DamagedEntryReport,
  PullRequestActivity,
  PullRequestSource,
  RepositoryRef,
} from '../source/pull-request-source.js';
import { overlapOf } from '../calendar/read-window.js';
import { mergedBetween, mergedWithin } from '../calendar/merged-within.js';
import { monthChunks } from '../calendar/month-chunks.js';

export type ReadMonthListener = (read: LocationRead, month: DateRange) => void;

export interface PooledReadListeners {
  onMonthFetched?: ReadMonthListener;
  damaged?: DamagedEntryReport;
}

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

function fromEachReadableRead<T>(
  histories: RepositoryHistory[],
  range: DateRange,
  task: (read: LocationRead, readable: DateRange) => Promise<T>,
): Promise<T[]> {
  return Promise.all(
    readableReads(histories, range).map(async ({ history, read, readable }) =>
      namingFailures(history, read, () => task(read, readable)),
    ),
  );
}

function fromExport(
  exported: PullRequestActivity[],
  readable: DateRange,
  onMonthRead: (month: DateRange) => void,
): Promise<PullRequestActivity[]> {
  monthChunks(readable).forEach(onMonthRead);
  return Promise.resolve(exported.filter(mergedWithin(readable)));
}

export interface LocatedPullRequest {
  pullRequest: PullRequestActivity;
  location: RepositoryRef;
}

export async function pooledPullRequests(
  source: PullRequestSource,
  histories: RepositoryHistory[],
  range: DateRange,
  { onMonthFetched, damaged }: PooledReadListeners = {},
): Promise<LocatedPullRequest[]> {
  const perRead = await fromEachReadableRead(histories, range, async (read, readable) => {
    const onMonthRead = (month: DateRange) => onMonthFetched?.(read, month);
    const pullRequests = await (read.exported
      ? fromExport(read.exported, readable, onMonthRead)
      : source.mergedPullRequests(read.location, readable, onMonthRead, { window: read.window, damaged }));
    return pullRequests.map((pullRequest) => ({ pullRequest, location: read.location }));
  });
  return perRead.flat();
}

function instantsWithin({ first, last }: InstantRange, readable: DateRange): InstantRange {
  const window = instantsCovering(readable, UTC);
  return { first: first > window.first ? first : window.first, last: last < window.last ? last : window.last };
}

export async function countMergedAcross(
  source: PullRequestSource,
  histories: RepositoryHistory[],
  span: InstantRange,
): Promise<number> {
  const dates = { since: calendarDateOf(span.first, UTC), until: calendarDateOf(span.last, UTC) };
  const counts = await fromEachReadableRead(histories, dates, (read, readable) => {
    const within = instantsWithin(span, readable);
    return read.exported
      ? Promise.resolve(read.exported.filter(mergedBetween(within)).length)
      : source.countMergedPullRequests(read.location, within);
  });
  return counts.reduce((sum, count) => sum + count, 0);
}
