import { expect, test } from 'vitest';
import { InMemoryLocalCache } from '#src/domain/index.ts';
import { UsageError } from '@fluxion/insight';
import { clearLocalCache } from '#src/domain/local-cache/clear-local-cache.ts';
import { localCacheStatus } from '#src/domain/local-cache/local-cache-status.ts';
import { api, web } from '#test/domain/repositories/migration-fixtures.ts';
import { portsOver } from '#test/domain/repository-ports.ts';

const docs = { ...web, name: 'docs' };
const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };

async function filledLocalCache(): Promise<InMemoryLocalCache> {
  const localCache = portsOver().localCache;
  await localCache.write(web, march, []);
  await localCache.write(web, april, []);
  await localCache.write(api, april, []);
  return localCache;
}

test('clearingEverythingDeletesEveryMonth', async () => {
  const localCache = await filledLocalCache();

  await clearLocalCache(localCache);

  expect(await localCacheStatus(localCache)).toEqual({ bytes: 0, months: 0, repositories: [] });
});

test('clearingEverythingReportsWhatWasDeleted', async () => {
  const localCache = await filledLocalCache();

  expect(await clearLocalCache(localCache)).toEqual({ repositories: 2, months: 3, bytes: 6 });
});

test('clearingOneRepositoryDeletesOnlyItsMonths', async () => {
  const localCache = await filledLocalCache();

  await clearLocalCache(localCache, web);

  expect({ web: localCache.savedPullRequests(web, april), api: localCache.savedPullRequests(api, april) }).toEqual({
    web: undefined,
    api: [],
  });
});

test('clearingOneRepositoryReportsWhatWasDeleted', async () => {
  const localCache = await filledLocalCache();

  expect(await clearLocalCache(localCache, web)).toEqual({ repositories: 1, months: 2, bytes: 4 });
});

test('aRepositoryIsFoundWhateverTheCaseOfItsName', async () => {
  const localCache = await filledLocalCache();

  await clearLocalCache(localCache, { host: 'New.GHE.com', owner: 'Team', name: 'Web' });

  expect(localCache.savedPullRequests(web, april)).toBeUndefined();
});

test('clearingARepositoryThatIsNotInTheLocalCacheIsAUsageError', async () => {
  const localCache = await filledLocalCache();

  await expect(clearLocalCache(localCache, docs)).rejects.toThrow(
    new UsageError(
      'The local cache holds nothing for new.ghe.com/team/docs. It holds: new.ghe.com/team/api, new.ghe.com/team/web',
    ),
  );
});

test('clearingARepositoryFromAnEmptyLocalCacheIsAUsageError', async () => {
  await expect(clearLocalCache(portsOver().localCache, docs)).rejects.toThrow(
    new UsageError('The local cache holds nothing for new.ghe.com/team/docs'),
  );
});
