import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryRepositoryFinder } from '#src/domain/index.ts';
import { hostWide, mergedOn, now, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';

test('theDashboardSaysWhichRepositoriesAreNewToAMigration', async () => {
  const ports = {
    pullRequests: sourceWith([web, mergedOn('2026-03-10')]),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [hostWide],
  };

  const dashboard = await readPullRequests(ports, { period: 'monthly', since: '2026-03-01' }, now);

  expect(dashboard.panels).toContainEqual({
    kind: 'migration',
    migration: { repositories: [], treatedAsNew: ['team/web'], notFound: [] },
  });
});
