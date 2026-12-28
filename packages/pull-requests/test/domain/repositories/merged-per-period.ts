import { InMemoryPublicHolidays } from '@fluxion/insight';
import {
  InMemoryRepositoryFinder,
  type InMemoryPullRequestSource,
  type MetricRequest,
  type Migration,
  type RepositoryRef,
} from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { now, web } from '#test/domain/repositories/migration-fixtures.ts';

export * from '#test/domain/repositories/migration-fixtures.ts';

export function mergedPerPeriod(
  source: InMemoryPullRequestSource,
  migrations: Migration[],
  overrides: Partial<MetricRequest> = {},
  repositories: RepositoryRef[] = [web],
) {
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(...repositories),
    migrations,
  };
  const request = {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    since: '2026-02-01',
    until: '2026-04-30',
    ...overrides,
  };
  return queryMetric(ports, request, now);
}
