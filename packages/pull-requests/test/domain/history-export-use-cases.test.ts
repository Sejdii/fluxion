import { expect, test } from 'vitest';
import { createHistoryExportUseCases, type ExportOutcome, type Migration } from '#src/domain/index.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';
import { portsOver, sourceOf } from '#test/domain/repository-ports.ts';

const web = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const oldWeb = { host: 'old.example.com', owner: 'team', name: 'web' };
const migration: Migration = {
  repository: web,
  from: '2026-03-10',
  former: [{ repository: oldWeb, until: '2026-03-07' }],
};

function history() {
  return createHistoryExportUseCases(
    portsOver({
      pullRequests: sourceOf([oldWeb, []]),
      repositories: checkoutsAt({ web }),
      readMigrations: (path) => Promise.resolve(path === 'moves.yaml' ? [migration] : []),
    }),
  );
}

test('theFormerRepositoriesOfTheNamedMigrationFileAreExported', async () => {
  const reported: ExportOutcome[] = [];

  await history().exportFormer({ repos: ['web'], force: false, migration: 'moves.yaml' }, (outcome) =>
    reported.push(outcome),
  );

  expect(reported).toEqual([expect.objectContaining({ status: 'saved', former: 'old.example.com/team/web' })]);
});
