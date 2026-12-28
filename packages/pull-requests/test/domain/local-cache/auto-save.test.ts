import { expect, test } from 'vitest';
import { type DateRange } from '@fluxion/insight';
import {
  autoSaving,
  CachingPullRequestSource,
  InMemoryAutoSaveSetting,
  InMemoryCache,
  InMemoryLocalCache,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { mergedOn, sourceWith } from '#test/domain/repositories/migration-fixtures.ts';

const repository: RepositoryRef = { host: 'ghe.example.com', owner: 'acme', name: 'app' };
const april: DateRange = { since: '2026-04-01', until: '2026-04-30' };
const mayToDate: DateRange = { since: '2026-05-01', until: '2026-05-20' };
const now = new Date('2026-05-20T12:00:00Z');

function world(on: boolean) {
  const source = sourceWith([repository, mergedOn('2026-04-10', '2026-05-10')]);
  const localCache = new InMemoryLocalCache();
  const setting = new InMemoryAutoSaveSetting(on);
  const caching = new CachingPullRequestSource(source, new InMemoryCache(), () => now, autoSaving(localCache, setting));
  return { source, localCache, caching };
}

test('withAutoSaveOnAnEndedMonthFetchedFromTheHostIsWrittenToTheLocalCache', async () => {
  const { localCache, caching } = world(true);

  await caching.mergedPullRequests(repository, april);

  expect(localCache.savedPullRequests(repository, april)?.map((pr) => pr.mergedAt)).toEqual(['2026-04-10T10:00:00Z']);
});

test('withAutoSaveOnTheMonthInProgressIsNotWritten', async () => {
  const { localCache, caching } = world(true);

  await caching.mergedPullRequests(repository, mayToDate);

  expect(await localCache.usage()).toEqual([]);
});

test('withAutoSaveOnAMonthReadFromTheLocalCacheIsNotWrittenAgain', async () => {
  const { localCache, caching } = world(true);
  await localCache.write(repository, april, mergedOn('2026-04-03'), { former: true });

  await caching.mergedPullRequests(repository, april);

  expect((await localCache.usage()).map((usage) => usage.former)).toEqual([true]);
});

test('withAutoSaveOffAnEndedMonthFetchedFromTheHostIsNotWritten', async () => {
  const { localCache, caching } = world(false);

  await caching.mergedPullRequests(repository, april);

  expect(await localCache.usage()).toEqual([]);
});

test('withAutoSaveOffAnEndedMonthInTheLocalCacheIsStillRead', async () => {
  const { source, localCache, caching } = world(false);
  await localCache.write(repository, april, mergedOn('2026-04-03'));

  const pullRequests = await caching.mergedPullRequests(repository, april);

  expect({ merged: pullRequests.map((pr) => pr.mergedAt), fetches: source.fetches }).toEqual({
    merged: ['2026-04-03T10:00:00Z'],
    fetches: 0,
  });
});

test('withAutoSaveOnAnOutdatedEntryIsReplaced', async () => {
  const { localCache, caching } = world(true);
  localCache.writeOutdated(repository, april);

  await caching.mergedPullRequests(repository, april);

  expect(localCache.savedPullRequests(repository, april)?.map((pr) => pr.mergedAt)).toEqual(['2026-04-10T10:00:00Z']);
});

test('turningAutoSaveOnWritesTheEndedMonthsAlreadyFetchedFromTheHost', async () => {
  const setting = new InMemoryAutoSaveSetting(false);
  const localCache = new InMemoryLocalCache();
  const source = sourceWith([repository, mergedOn('2026-04-10', '2026-05-10')]);
  const caching = new CachingPullRequestSource(source, new InMemoryCache(), () => now, autoSaving(localCache, setting));
  await caching.mergedPullRequests(repository, { since: '2026-04-01', until: '2026-05-20' });

  await setting.turn(true);
  await caching.saveFetchedMonths();

  expect((await localCache.usage()).map((usage) => usage.months)).toEqual([1]);
});

test('monthsFetchedBeforeARefreshAreNotWrittenWhenAutoSaveTurnsOn', async () => {
  const setting = new InMemoryAutoSaveSetting(false);
  const localCache = new InMemoryLocalCache();
  const source = sourceWith([repository, mergedOn('2026-04-10')]);
  const caching = new CachingPullRequestSource(source, new InMemoryCache(), () => now, autoSaving(localCache, setting));
  await caching.mergedPullRequests(repository, april);
  await caching.clear();

  await setting.turn(true);
  await caching.saveFetchedMonths();

  expect(await localCache.usage()).toEqual([]);
});
