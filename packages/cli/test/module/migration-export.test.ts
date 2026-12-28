import {
  InMemoryExportStore,
  InMemoryPullRequestSource,
  type Migration,
  type RepositoryRef,
} from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

const former: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };
const migration: Migration = {
  repository: web,
  from: '2026-03-10',
  former: [{ repository: former, until: '2026-03-07' }],
};

test('exportingAFormerRepositorySavesItsHistoryAndRecordsTheFile', async () => {
  const source = new InMemoryPullRequestSource();
  source.set(former, [mergedOn('2026-03-05')]);
  const store = new InMemoryExportStore();
  const adapters = adaptersOver({
    pullRequests: source,
    repositories: locatorOf('/work', () => [{ path: 'web', repository: web }]),
    readMigrations: () => Promise.resolve([migration]),
    exportStore: () => store,
  });

  const outcome = await outcomeOf(composeCli(adapters), ['migration', 'export', '--repos', 'web']);

  const file = 'exports/old.example.com/team/web.json';
  const stdout = [
    `acme/web: saved old.example.com/team/web, 1 merged pull requests through 2026-03-07, to ${file}`,
    'Saved 1, skipped 0, not found 0, failed 0',
    '',
  ].join('\n');
  expect({ outcome, saved: await store.load(file), declared: store.declared([migration]) }).toEqual({
    outcome: { code: 0, stderr: '', stdout },
    saved: { repository: former, until: '2026-03-07', pullRequests: [mergedOn('2026-03-05')] },
    declared: [{ ...migration, former: [{ repository: former, until: '2026-03-07', file }] }],
  });
});
