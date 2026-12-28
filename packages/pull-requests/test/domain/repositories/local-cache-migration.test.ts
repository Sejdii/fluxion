import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryExportStore,
  InMemoryLocalCache,
  withoutSaving,
  InMemoryRepositoryFinder,
  type Migration,
} from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { mergedOn, now, oldWeb, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';

const named: Migration = { repository: web, from: '2026-03-10', former: [{ repository: oldWeb, until: '2026-03-07' }] };
const march = { since: '2026-03-01', until: '2026-03-07' };
const overall = { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'overall', until: '2026-03-31' };

function portsWith(localCache: InMemoryLocalCache, migration: Migration, exports = new InMemoryExportStore()) {
  const source = sourceWith([web, []], [oldWeb, mergedOn('2026-03-02')]);
  return {
    pullRequests: new CachingPullRequestSource(source, new InMemoryCache(), () => now, withoutSaving(localCache)),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [migration],
    exports,
  };
}

test('aFormerRepositoryIsReadFromItsReadDaysInTheLocalCacheWhateverTheRange', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(oldWeb, march, mergedOn('2026-03-04', '2026-03-06'));

  const result = await queryMetric(portsWith(localCache, named), { ...overall, since: '2026-03-05' }, now);

  expect(result.rows.map((row) => row.value)).toEqual([1]);
});

test('aFormerRepositoryWithAnExportIsReadFromTheExportNotTheLocalCache', async () => {
  const localCache = new InMemoryLocalCache();
  await localCache.write(oldWeb, march, mergedOn('2026-03-04', '2026-03-06'));
  const exports = new InMemoryExportStore();
  exports.put('web.json', {
    repository: oldWeb,
    until: '2026-03-07',
    pullRequests: mergedOn('2026-03-01', '2026-03-03', '2026-03-05'),
  });
  const exported: Migration = { ...named, former: [{ repository: oldWeb, until: '2026-03-07', file: 'web.json' }] };

  const result = await queryMetric(portsWith(localCache, exported, exports), { ...overall, since: '2026-03-01' }, now);

  expect(result.rows.map((row) => row.value)).toEqual([3]);
});
