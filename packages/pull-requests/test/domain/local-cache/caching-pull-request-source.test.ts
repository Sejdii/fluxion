import { expect, test } from 'vitest';
import { DataError, type DateRange, type InstantRange } from '@fluxion/insight';
import {
  deletedAccount,
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryPullRequestSource,
  type FetchedPullRequest,
  type PullRequestActivity,
  type PullRequestSource,
  type RepositoryRef,
} from '#src/domain/index.ts';

const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const range: DateRange = { since: '2026-01-01', until: '2026-01-31' };
const wholeRange: InstantRange = { first: `${range.since}T00:00:00Z`, last: `${range.until}T23:59:59Z` };

function pullRequest(number: number): PullRequestActivity {
  return {
    number,
    author: deletedAccount,
    createdAt: '2026-01-01T00:00:00Z',
    state: 'merged',
    mergedAt: '2026-01-10T00:00:00Z',
    additions: 1,
    deletions: 1,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

class CountingSource implements PullRequestSource {
  calls = 0;
  failNext = false;
  private release: (() => void) | undefined;
  private readonly inner = new InMemoryPullRequestSource();

  constructor(private readonly gated = false) {
    this.inner.set(repository, [pullRequest(1)]);
  }

  async mergedPullRequests(repo: RepositoryRef, requested: DateRange): Promise<PullRequestActivity[]> {
    this.calls += 1;
    if (this.gated) await new Promise<void>((resolve) => (this.release = resolve));
    if (this.failNext) {
      this.failNext = false;
      throw new DataError('rate limit');
    }
    return this.inner.mergedPullRequests(repo, requested);
  }

  repositoryExists(repo: RepositoryRef): Promise<boolean> {
    return this.inner.repositoryExists(repo);
  }

  countMergedPullRequests(repo: RepositoryRef, span: InstantRange): Promise<number> {
    return this.inner.countMergedPullRequests(repo, span);
  }

  pullRequest(repo: RepositoryRef, number: number): Promise<FetchedPullRequest | undefined> {
    return this.inner.pullRequest(repo, number);
  }

  open(): void {
    this.release?.();
  }
}

function decorate(source: PullRequestSource): CachingPullRequestSource {
  return new CachingPullRequestSource(source, new InMemoryCache());
}

test('shouldServeRepeatedRequestForSameKeyFromCache', async () => {
  const source = new CountingSource();
  const caching = decorate(source);
  await caching.mergedPullRequests(repository, range);

  const again = await caching.mergedPullRequests(repository, range);

  expect(again).toHaveLength(1);
  expect(source.calls).toBe(1);
});

test('shouldNarrowACachedMonthToTheRequestedDates', async () => {
  const source = new CountingSource();
  const caching = decorate(source);
  await caching.mergedPullRequests(repository, range);

  const narrowed = await caching.mergedPullRequests(repository, { since: '2026-01-11', until: '2026-01-31' });

  expect(narrowed).toEqual([]);
  expect(source.calls).toBe(1);
});

test('shouldFetchAgainForDifferentRepository', async () => {
  const source = new CountingSource();
  const caching = decorate(source);
  await caching.mergedPullRequests(repository, range);

  await caching.mergedPullRequests({ ...repository, name: 'other' }, range);

  expect(source.calls).toBe(2);
});

test('shouldShareOneFetchBetweenConcurrentCallers', async () => {
  const source = new CountingSource(true);
  const caching = decorate(source);
  const first = caching.mergedPullRequests(repository, range);
  const second = caching.mergedPullRequests(repository, range);
  await Promise.resolve();
  await Promise.resolve();

  source.open();

  expect(await first).toEqual(await second);
  expect(source.calls).toBe(1);
});

test('shouldNotCacheFailures', async () => {
  const source = new CountingSource();
  const caching = decorate(source);
  source.failNext = true;
  await expect(caching.mergedPullRequests(repository, range)).rejects.toBeInstanceOf(DataError);

  const retry = await caching.mergedPullRequests(repository, range);

  expect(retry).toHaveLength(1);
  expect(source.calls).toBe(2);
});

test('shouldRefetchAfterClear', async () => {
  const source = new CountingSource();
  const caching = decorate(source);
  await caching.mergedPullRequests(repository, range);

  await caching.clear();
  await caching.mergedPullRequests(repository, range);

  expect(source.calls).toBe(2);
});

test('shouldFetchASinglePullRequestFromTheSource', async () => {
  const source = new CountingSource();

  const fetched = await decorate(source).pullRequest(repository, 1);

  expect(fetched?.number).toBe(1);
});

test('inMemorySourceCanBeToldToFailWithADataError', async () => {
  const source = new InMemoryPullRequestSource();
  source.failWith(new DataError('rate limit'));

  await expect(source.mergedPullRequests(repository, range)).rejects.toBeInstanceOf(DataError);
});

test('inMemorySourceRecoversWhenTheFailureIsCleared', async () => {
  const source = new InMemoryPullRequestSource();
  source.failWith(new DataError('rate limit'));
  source.failWith();

  await expect(source.mergedPullRequests(repository, range)).resolves.toEqual([]);
});

test('inMemorySourceCountsTheFetchesItServes', async () => {
  const source = new InMemoryPullRequestSource();

  await source.mergedPullRequests(repository, range);
  await source.mergedPullRequests(repository, range);

  expect(source.fetches).toBe(2);
});

test('countingReturnsTheSourcesCount', async () => {
  const caching = new CachingPullRequestSource(new CountingSource(), new InMemoryCache());

  expect(await caching.countMergedPullRequests(repository, wholeRange)).toBe(1);
});

test('countingFetchesNoMonths', async () => {
  const inner = new CountingSource();
  const caching = new CachingPullRequestSource(inner, new InMemoryCache());

  await caching.countMergedPullRequests(repository, wholeRange);

  expect(inner.calls).toBe(0);
});
