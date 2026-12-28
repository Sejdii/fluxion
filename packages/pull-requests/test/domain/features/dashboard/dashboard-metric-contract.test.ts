import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryPullRequestSource, InMemoryRepositoryFinder } from '#src/domain/index.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'app' };
const SHARED = [
  'chart',
  'id',
  'options',
  'panels',
  'presentation',
  'rows',
  'singleValue',
  'statistics',
  'trend',
  'unit',
  'view',
];

test('aMetricCarriesOnlySharedFieldsAndPanels', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(repository, []);
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(repository),
  };

  const { metrics } = await readPullRequests(ports, { period: 'monthly' }, new Date('2026-03-20T10:00:00Z'));

  const fields = new Set(metrics.flatMap((metric) => Object.keys(metric)));
  expect([...fields].filter((field) => !SHARED.includes(field))).toEqual([]);
});
