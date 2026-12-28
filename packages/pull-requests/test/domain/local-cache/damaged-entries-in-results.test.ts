import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryLocalCache,
  InMemoryRepositoryFinder,
  withoutSaving,
} from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { mergedOn, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';

const now = new Date('2026-05-20T10:00:00Z');
const april = { since: '2026-04-01', until: '2026-04-30' };

function damagedApril() {
  const source = sourceWith([web, mergedOn('2026-04-10')]);
  const localCache = new InMemoryLocalCache();
  localCache.writeDamaged(web, april);
  const pullRequests = new CachingPullRequestSource(source, new InMemoryCache(), () => now, withoutSaving(localCache));
  return {
    pullRequests,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    localCache,
  };
}

const damaged = [{ repository: 'new.ghe.com/team/web', months: ['2026-04'] }];

test('aMetricResultCarriesTheDamagedEntries', async () => {
  const request = { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'monthly', ...april };

  const result = await queryMetric(damagedApril(), request, now);

  expect(result.damaged).toEqual(damaged);
});

test('aDashboardResultCarriesTheDamagedEntries', async () => {
  const dashboard = await readPullRequests(damagedApril(), { period: 'monthly', ...april }, now);

  expect(dashboard.panels).toContainEqual({ kind: 'damaged-entries', damaged });
});
