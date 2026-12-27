import {
  InMemoryRepositoryFinder,
  type InMemoryPullRequestSource,
  type MetricRequest,
  type Migration,
  type RepositoryRef,
} from '../../src/index.js';
import { queryMetric } from '../../src/features/query-metric/query-metric.js';
import { now, web } from '../../../pull-requests/test/domain/repositories/migration-fixtures.js';

export * from '../../../pull-requests/test/domain/repositories/migration-fixtures.js';

export function mergedPerPeriod(
  source: InMemoryPullRequestSource,
  migrations: Migration[],
  overrides: Partial<MetricRequest> = {},
  repositories: RepositoryRef[] = [web],
) {
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(...repositories), migrations };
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
