import { expect, test } from 'vitest';
import { type DateRange } from '@fluxion/insight';
import {
  CachingPullRequestSource,
  DamagedEntryLog,
  InMemoryCache,
  withoutSaving,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { mergedOn, sourceWith } from '#test/domain/repositories/migration-fixtures.ts';
import { portsOver } from '#test/domain/repository-ports.ts';

const repository: RepositoryRef = { host: 'ghe.example.com', owner: 'acme', name: 'app' };
const april: DateRange = { since: '2026-04-01', until: '2026-04-30' };
const mayToDate: DateRange = { since: '2026-05-01', until: '2026-05-20' };
const now = new Date('2026-05-20T12:00:00Z');

function world() {
  const source = sourceWith([repository, mergedOn('2026-04-10', '2026-05-10')]);
  const localCache = portsOver().localCache;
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

  expect(localCache.savedPullRequests(repository, april)).toBeUndefined();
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

test('aDamagedEntryIsRefetchedFromTheHostAndReplacedEvenWithAutoSaveOff', async () => {
  const { source, localCache, caching } = world();
  localCache.writeDamaged(repository, april);

  const pullRequests = await caching.mergedPullRequests(repository, april);

  expect({
    merged: pullRequests.map((pr) => pr.mergedAt),
    fetches: source.fetches,
    replaced: localCache.savedPullRequests(repository, april)?.map((pr) => pr.mergedAt),
  }).toEqual({ merged: ['2026-04-10T10:00:00Z'], fetches: 1, replaced: ['2026-04-10T10:00:00Z'] });
});

test('damagedEntriesAreReportedOncePerRepositoryWithTheirMonths', async () => {
  const { localCache, caching } = world();
  const march = { since: '2026-03-01', until: '2026-03-31' };
  localCache.writeDamaged(repository, march);
  localCache.writeDamaged(repository, april);
  const damaged = new DamagedEntryLog();
  await caching.mergedPullRequests(repository, { since: march.since, until: april.until }, undefined, { damaged });

  const reports = [damaged.take(), damaged.take()];

  expect(reports).toEqual([[{ repository: 'ghe.example.com/acme/app', months: ['2026-03', '2026-04'] }], []]);
});

test('aReplacedDamagedEntryIsNotReportedAgainOnTheNextLoad', async () => {
  const { localCache, caching } = world();
  localCache.writeDamaged(repository, april);
  await caching.mergedPullRequests(repository, april, undefined, { damaged: new DamagedEntryLog() });

  await caching.clear();
  const damaged = new DamagedEntryLog();
  await caching.mergedPullRequests(repository, april, undefined, { damaged });

  expect(damaged.take()).toEqual([]);
});

test('concurrentReadsEachReportOnlyTheirOwnDamagedEntries', async () => {
  const { localCache, caching } = world();
  const march = { since: '2026-03-01', until: '2026-03-31' };
  localCache.writeDamaged(repository, march);
  localCache.writeDamaged(repository, april);
  const [inMarch, inApril] = [new DamagedEntryLog(), new DamagedEntryLog()];

  await Promise.all([
    caching.mergedPullRequests(repository, march, undefined, { damaged: inMarch }),
    caching.mergedPullRequests(repository, april, undefined, { damaged: inApril }),
  ]);

  expect([inMarch.take(), inApril.take()]).toEqual([
    [{ repository: 'ghe.example.com/acme/app', months: ['2026-03'] }],
    [{ repository: 'ghe.example.com/acme/app', months: ['2026-04'] }],
  ]);
});

test('anOutdatedEntryIsRefetchedFromTheHostWithoutAReport', async () => {
  const { source, localCache, caching } = world();
  localCache.writeOutdated(repository, april);
  const damaged = new DamagedEntryLog();

  const pullRequests = await caching.mergedPullRequests(repository, april, undefined, { damaged });

  expect({
    merged: pullRequests.map((pr) => pr.mergedAt),
    fetches: source.fetches,
    reported: damaged.take(),
  }).toEqual({ merged: ['2026-04-10T10:00:00Z'], fetches: 1, reported: [] });
});

test('withAutoSaveOffAnOutdatedEntryIsNotReplaced', async () => {
  const { localCache, caching } = world();
  localCache.writeOutdated(repository, april);

  await caching.mergedPullRequests(repository, april);

  expect((await localCache.usage()).map((usage) => usage.outdatedMonths)).toEqual([1]);
});
