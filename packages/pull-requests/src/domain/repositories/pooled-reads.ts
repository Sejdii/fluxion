import { type DateRange, type InstantRange, calendarDateOf, instantsCovering, UTC, overlapOf } from '@fluxion/insight';
import { namingFailures, type LocationRead, type RepositoryHistory } from '#src/domain/repositories/migration.ts';
import type {
  DamagedEntryReport,
  PullRequestActivity,
  PullRequestSource,
  RepositoryRef,
} from '#src/domain/source/pull-request-source.ts';
import { mergedBetween, mergedWithin } from '#src/domain/calendar/merged-within.ts';
import { monthChunks } from '#src/domain/calendar/month-chunks.ts';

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
  task: (read: LocationRead, readable: DateRange, current: RepositoryRef) => Promise<T>,
): Promise<T[]> {
  return Promise.all(
    readableReads(histories, range).map(async ({ history, read, readable }) =>
      namingFailures(history, read, () => task(read, readable, history.current)),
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
  current: RepositoryRef;
}

export async function pooledPullRequests(
  source: PullRequestSource,
  histories: RepositoryHistory[],
  range: DateRange,
  { onMonthFetched, damaged }: PooledReadListeners = {},
): Promise<LocatedPullRequest[]> {
  const perRead = await fromEachReadableRead(histories, range, async (read, readable, current) => {
    const onMonthRead = (month: DateRange) => onMonthFetched?.(read, month);
    const pullRequests = await (read.exported
      ? fromExport(read.exported, readable, onMonthRead)
      : source.mergedPullRequests(read.location, readable, onMonthRead, { window: read.window, damaged }));
    return pullRequests.map((pullRequest) => ({ pullRequest, location: read.location, current }));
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
