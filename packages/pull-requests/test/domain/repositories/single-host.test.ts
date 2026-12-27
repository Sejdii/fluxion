import { readPullRequests } from '../read-pull-requests.js';
import { expect, test } from 'vitest';
import {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  MixedHostsError,
  type RepositoryRef,
} from '../../../src/domain/index.js';
import { queryMetric } from '../../../src/domain/features/query-metric/query-metric.js';
import { queryPullRequestCount } from '../../../src/domain/features/count/count-query.js';
import type { MetricPorts } from '../../../src/domain/metric-ports.js';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const api: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'api' };
const internal: RepositoryRef = { host: 'github.corp.example', owner: 'corp', name: 'internal' };
const now = new Date('2026-03-20T10:00:00Z');
const BY_HOST = new Map([
  ['github.com', [app, api]],
  ['github.corp.example', [internal]],
]);

function portsOf(...repositories: RepositoryRef[]): MetricPorts {
  return { pullRequests: new InMemoryPullRequestSource(), repositories: new InMemoryRepositoryFinder(...repositories) };
}

test('metricOverSeveralHostsIsAUsageError', async () => {
  const result = queryMetric(
    portsOf(app, internal, api),
    { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'monthly' },
    now,
  );

  await expect(result).rejects.toThrow(new MixedHostsError(BY_HOST, []));
});

test('theMixedHostsErrorListsTheRepositoriesByHost', async () => {
  const result = queryPullRequestCount(portsOf(app, internal, api), {}, now);

  await expect(result).rejects.toThrow(
    'Repositories must all be on the same host. github.com: acme/app, acme/api; github.corp.example: corp/internal. Choose repositories from one host',
  );
});

test('dashboardOverSeveralHostsIsAUsageError', async () => {
  const result = readPullRequests(portsOf(app, internal, api), { family: 'pr', period: 'monthly' }, now);

  await expect(result).rejects.toThrow(new MixedHostsError(BY_HOST, []));
});

test('countOverSeveralHostsIsAUsageError', async () => {
  const result = queryPullRequestCount(portsOf(app, internal, api), {}, now);

  await expect(result).rejects.toThrow(new MixedHostsError(BY_HOST, []));
});

test('repositoriesOnOneEnterpriseHostArePooled', async () => {
  const result = await queryPullRequestCount(portsOf(internal, { ...internal, name: 'other' }), {}, now);

  expect(result.count).toBe(0);
});
