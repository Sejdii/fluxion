import { expect, test } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryLocalCache,
  withoutSaving,
  type DateRange,
  type RepositoryRef,
} from '../../src/index.js';
import { mergedOn, sourceWith } from '../repositories/migration-fixtures.js';

const repository: RepositoryRef = { host: 'ghe.example.com', owner: 'acme', name: 'app' };
const april: DateRange = { since: '2026-04-01', until: '2026-04-30' };
const mayToDate: DateRange = { since: '2026-05-01', until: '2026-05-20' };
const now = new Date('2026-05-20T12:00:00Z');

function world() {
  const source = sourceWith([repository, mergedOn('2026-04-10', '2026-05-10')]);
  const localCache = new InMemoryLocalCache();
  const caching = new CachingPullRequestSource(source, new InMemoryCache(), () => now, withoutSaving(localCache));
  return { source, localCache, caching };
}

test('anEndedMonthInTheLocalCacheIsReadInsteadOfTheHost', async () => {
  const { source, localCache, caching } = world();
  await localCache.write(repository, april, mergedOn('2026-04-03'));

  const pullRequests = await caching.mergedPullRequests(repository, april);

  expect({ merged: pullRequests.map((pr) => pr.mergedAt), fetches: source.fetches }).toEqual({
    merged: ['2026-04-03T10:00:00Z'],
    fetches: 0,
  });
});

test('anEndedMonthMissingFromTheLocalCacheIsFetchedFromTheHost', async () => {
  const { source, caching } = world();

  const pullRequests = await caching.mergedPullRequests(repository, april);

  expect({ merged: pullRequests.map((pr) => pr.mergedAt), fetches: source.fetches }).toEqual({
    merged: ['2026-04-10T10:00:00Z'],
    fetches: 1,
  });
});

test('theMonthInProgressIsFetchedFromTheHostEvenWhenTheLocalCacheHoldsIt', async () => {
  const { localCache, caching } = world();
  await localCache.write(repository, mayToDate, mergedOn('2026-05-02'));

  const pullRequests = await caching.mergedPullRequests(repository, mayToDate);

  expect(pullRequests.map((pr) => pr.mergedAt)).toEqual(['2026-05-10T10:00:00Z']);
});

test('fetchingAnEndedMonthDoesNotWriteItToTheLocalCache', async () => {
  const { localCache, caching } = world();

  await caching.mergedPullRequests(repository, april);

  expect(await localCache.read(repository, april)).toBeUndefined();
});

test('refreshRefetchesOnlyTheMonthInProgressWhenEndedMonthsAreInTheLocalCache', async () => {
  const { source, localCache, caching } = world();
  await localCache.write(repository, april, mergedOn('2026-04-03'));
  const aprilToDate = { since: april.since, until: mayToDate.until };
  await caching.mergedPullRequests(repository, aprilToDate);

  await caching.clear();
  await caching.mergedPullRequests(repository, aprilToDate);

  const may = { since: '2026-05-01', until: '2026-05-31' };
  expect(source.requested).toEqual([may, may]);
});
