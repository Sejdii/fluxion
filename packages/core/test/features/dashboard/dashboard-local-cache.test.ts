import { expect, test } from 'vitest';
import {
  InMemoryLocalCache,
  InMemoryRepositoryFinder,
  queryDashboard,
  queryLocalCacheCoverage,
} from '../../../src/index.js';
import { api, mergedOn, sourceWith, web } from '../../repositories/migration-fixtures.js';

const now = new Date('2026-05-20T10:00:00Z');
const march = { since: '2026-03-01', until: '2026-03-31' };
const april = { since: '2026-04-01', until: '2026-04-30' };
const request = { family: 'pr', period: 'monthly', since: '2026-03-01', until: '2026-05-20' };

function world() {
  const source = sourceWith([web, mergedOn('2026-03-10')], [api, mergedOn('2026-04-10')]);
  const localCache = new InMemoryLocalCache();
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(web, api), localCache };
  return { localCache, ports };
}

test('theDashboardReportsWhichEndedMonthsOfEachRepositoryAreInTheLocalCache', async () => {
  const { localCache, ports } = world();
  await localCache.write(web, march, mergedOn('2026-03-10'));
  await localCache.write(web, april, []);
  await localCache.write(api, april, []);

  const dashboard = await queryDashboard(ports, request, now);

  expect(dashboard.localCache).toEqual({
    months: ['2026-03', '2026-04'],
    inProgress: '2026-05',
    repositories: [
      { repository: 'new.ghe.com/team/web', months: ['2026-03', '2026-04'], cached: ['2026-03', '2026-04'] },
      { repository: 'new.ghe.com/team/api', months: ['2026-03', '2026-04'], cached: ['2026-04'] },
    ],
  });
});

test('aRangeThatEndedReportsNoMonthInProgress', async () => {
  const { ports } = world();

  const dashboard = await queryDashboard(ports, { ...request, until: '2026-04-30' }, now);

  expect(dashboard.localCache).toMatchObject({ months: ['2026-03', '2026-04'], inProgress: null });
});

test('withoutALocalCacheTheDashboardReportsNoCoverage', async () => {
  const { ports } = world();

  const dashboard = await queryDashboard(
    { pullRequests: ports.pullRequests, repositories: ports.repositories },
    request,
    now,
  );

  expect(dashboard.localCache).toBeUndefined();
});

test('theCoverageOfARangeCanBeAskedForWithoutTheDashboard', async () => {
  const { localCache, ports } = world();
  await localCache.write(api, march, []);

  const coverage = await queryLocalCacheCoverage(ports, request, now);

  expect(coverage.repositories.map(({ repository, cached }) => [repository, cached])).toEqual([
    ['new.ghe.com/team/web', []],
    ['new.ghe.com/team/api', ['2026-03']],
  ]);
});
