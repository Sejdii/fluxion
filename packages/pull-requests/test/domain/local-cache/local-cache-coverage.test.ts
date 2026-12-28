import { expect, test } from 'vitest';
import { queryLocalCacheCoverage } from '#src/domain/index.ts';
import { api, mergedOn, sourceWith, web } from '#test/domain/repositories/migration-fixtures.ts';
import { finding, portsOver, localCacheOf } from '#test/domain/repository-ports.ts';

const now = new Date('2026-05-20T10:00:00Z');
const march = { since: '2026-03-01', until: '2026-03-31' };

test('theCoverageOfARangeCanBeAskedForWithoutTheDashboard', async () => {
  const source = sourceWith([web, mergedOn('2026-03-10')], [api, mergedOn('2026-04-10')]);
  const localCache = localCacheOf();
  const ports = portsOver({ pullRequests: source, repositories: finding(web, api), localCache });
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
