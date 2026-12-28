import { expect, test } from 'vitest';
import { hostWide, mergedOn, now, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { finding, portsOver } from '#test/domain/repository-ports.ts';

test('theDashboardSaysWhichRepositoriesAreNewToAMigration', async () => {
  const ports = portsOver({
    pullRequests: sourceWith([web, mergedOn('2026-03-10')]),
    repositories: finding(web),
    migrations: [hostWide],
  });

  const dashboard = await readPullRequests(ports, { period: 'monthly', since: '2026-03-01' }, now);

  expect(dashboard.panels).toContainEqual({
    kind: 'migration',
    migration: { repositories: [], treatedAsNew: ['team/web'], notFound: [] },
  });
});
