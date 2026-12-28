import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryLocalCache, InMemoryRepositoryFinder, queryLocalCacheCoverage } from '#src/domain/index.ts';
import { api, mergedOn, sourceWith, web } from '#test/domain/repositories/migration-fixtures.ts';

const now = new Date('2026-05-20T10:00:00Z');
const march = { since: '2026-03-01', until: '2026-03-31' };

test('theCoverageOfARangeCanBeAskedForWithoutTheDashboard', async () => {
  const source = sourceWith([web, mergedOn('2026-03-10')], [api, mergedOn('2026-04-10')]);
  const localCache = new InMemoryLocalCache();
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web, api),
    localCache,
  };
  await localCache.write(api, march, []);

  const coverage = await queryLocalCacheCoverage(
    ports,
    { period: 'monthly', since: '2026-03-01', until: '2026-05-20' },
    now,
  );

  expect(coverage.repositories.map(({ repository, cached }) => [repository, cached])).toEqual([
    ['new.ghe.com/team/web', []],
    ['new.ghe.com/team/api', ['2026-03']],
  ]);
});
