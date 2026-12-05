import { expect, test } from 'vitest';
import { InMemoryLocalCache, UsageError, clearLocalCache, localCacheStatus } from '../../../src/index.js';
import { api, web } from '../../repositories/migration-fixtures.js';

const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };

async function filledLocalCache(): Promise<InMemoryLocalCache> {
  const localCache = new InMemoryLocalCache();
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

  await clearLocalCache(localCache, 'new.ghe.com/team/web');

  expect({ web: await localCache.read(web, april), api: await localCache.read(api, april) }).toEqual({
    web: undefined,
    api: [],
  });
});

test('clearingOneRepositoryReportsWhatWasDeleted', async () => {
  const localCache = await filledLocalCache();

  expect(await clearLocalCache(localCache, 'new.ghe.com/team/web')).toEqual({ repositories: 1, months: 2, bytes: 4 });
});

test('aRepositoryIsFoundWhateverTheCaseOfItsName', async () => {
  const localCache = await filledLocalCache();

  await clearLocalCache(localCache, 'New.GHE.com/Team/Web');

  expect(await localCache.read(web, april)).toBeUndefined();
});

test('clearingARepositoryThatIsNotInTheLocalCacheIsAUsageError', async () => {
  const localCache = await filledLocalCache();

  await expect(clearLocalCache(localCache, 'new.ghe.com/team/docs')).rejects.toThrow(
    new UsageError(
      'The local cache holds nothing for new.ghe.com/team/docs. It holds: new.ghe.com/team/api, new.ghe.com/team/web',
    ),
  );
});

test('aRepositoryNotWrittenAsHostOwnerAndNameIsAUsageError', async () => {
  await expect(clearLocalCache(new InMemoryLocalCache(), 'team/web')).rejects.toThrow(
    new UsageError('Invalid repository "team/web". Use host/owner/name, such as github.com/acme/api'),
  );
});

test('clearingARepositoryFromAnEmptyLocalCacheIsAUsageError', async () => {
  await expect(clearLocalCache(new InMemoryLocalCache(), 'new.ghe.com/team/docs')).rejects.toThrow(
    new UsageError('The local cache holds nothing for new.ghe.com/team/docs'),
  );
});
