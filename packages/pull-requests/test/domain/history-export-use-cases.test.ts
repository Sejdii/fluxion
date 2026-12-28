import { expect, test } from 'vitest';
import {
  createHistoryExportUseCases,
  InMemoryExportStore,
  InMemoryPullRequestSource,
  type ExportOutcome,
  type Migration,
} from '#src/domain/index.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';

const web = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const oldWeb = { host: 'old.example.com', owner: 'team', name: 'web' };
const migration: Migration = {
  repository: web,
  from: '2026-03-10',
  former: [{ repository: oldWeb, until: '2026-03-07' }],
};

function history() {
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(oldWeb, []);
  return createHistoryExportUseCases({
    pullRequests,
    repositories: checkoutsAt({ web }),
    readMigrations: (path) => Promise.resolve(path === 'moves.yaml' ? [migration] : []),
    exportStore: () => new InMemoryExportStore(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  });
}

test('theFormerRepositoriesOfTheNamedMigrationFileAreExported', async () => {
  const reported: ExportOutcome[] = [];

  await history().exportFormer({ repos: ['web'], force: false, migration: 'moves.yaml' }, (outcome) =>
    reported.push(outcome),
  );

  expect(reported).toEqual([expect.objectContaining({ status: 'saved', former: 'old.example.com/team/web' })]);
});
