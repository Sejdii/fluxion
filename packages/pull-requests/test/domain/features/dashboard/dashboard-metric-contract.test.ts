import { expect, test } from 'vitest';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { finding, portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'app' };
const SHARED = [
  'breakdown',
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
  const source = sourceOf([repository, []]);
  const ports = portsOver({ pullRequests: source, repositories: finding(repository) });

  const { metrics } = await readPullRequests(ports, { period: 'monthly' }, new Date('2026-03-20T10:00:00Z'));

  const fields = new Set(metrics.flatMap((metric) => Object.keys(metric)));
  expect([...fields].filter((field) => !SHARED.includes(field))).toEqual([]);
});
