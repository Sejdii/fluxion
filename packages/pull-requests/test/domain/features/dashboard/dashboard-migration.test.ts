import { expect, test } from 'vitest';
import { InMemoryRepositoryFinder } from '../../../../src/domain/index.js';
import { hostWide, mergedOn, now, sourceWith, web } from '../../repositories/merged-per-period.js';
import { readPullRequests } from '../../read-pull-requests.js';

test('theDashboardSaysWhichRepositoriesAreNewToAMigration', async () => {
  const ports = {
    pullRequests: sourceWith([web, mergedOn('2026-03-10')]),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [hostWide],
  };

  const dashboard = await readPullRequests(ports, { period: 'monthly', since: '2026-03-01' }, now);

  expect(dashboard.panels).toContainEqual({
    kind: 'migration',
    migration: { repositories: [], treatedAsNew: ['team/web'], notFound: [] },
  });
});
