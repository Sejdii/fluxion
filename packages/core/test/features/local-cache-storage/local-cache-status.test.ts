import { expect, test } from 'vitest';
import { InMemoryLocalCache } from '../../../src/index.js';
import { localCacheStatus } from '../../../src/features/local-cache-storage/local-cache-status.js';
import { api, oldWeb, web } from '../../repositories/migration-fixtures.js';

const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };

test('theStatusOfAnEmptyLocalCacheHasNoRepositories', async () => {
  expect(await localCacheStatus(new InMemoryLocalCache())).toEqual({ bytes: 0, months: 0, repositories: [] });
});

test('theStatusSumsTheMonthsAndSizeOfEveryRepository', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, march, []);
  await localCache.write(web, april, []);
  await localCache.write(api, april, []);

  const status = await localCacheStatus(localCache);

  expect({ bytes: status.bytes, months: status.months }).toEqual({ bytes: 6, months: 3 });
});

test('theStatusListsEachRepositoryByNameWithItsMonthsAndSize', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, march, []);
  await localCache.write(web, april, []);
  await localCache.write(api, april, []);

  const status = await localCacheStatus(localCache);

  expect(status.repositories).toEqual([
    {
      repository: api,
      months: 1,
      cachedMonths: [{ month: '2026-04', bytes: 2, outdated: false }],
      bytes: 2,
      outdatedMonths: 0,
      former: false,
    },
    {
      repository: web,
      months: 2,
      cachedMonths: [
        { month: '2026-03', bytes: 2, outdated: false },
        { month: '2026-04', bytes: 2, outdated: false },
      ],
      bytes: 4,
      outdatedMonths: 0,
      former: false,
    },
  ]);
});

test('theStatusCountsTheMonthsSavedByAnOlderVersion', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(web, march, []);
  localCache.writeOutdated(web, april);

  const status = await localCacheStatus(localCache);

  expect(status.repositories).toEqual([expect.objectContaining({ months: 2, outdatedMonths: 1 })]);
});

test('theStatusMarksAFormerRepository', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(oldWeb, march, [], { former: true });

  const status = await localCacheStatus(localCache);

  expect(status.repositories).toEqual([expect.objectContaining({ repository: oldWeb, former: true })]);
});
