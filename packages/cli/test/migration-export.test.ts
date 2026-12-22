import {
  InMemoryExportStore,
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryLocalCache,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  DataError,
  type Migration,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const web: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const api: RepositoryRef = { ...web, name: 'api' };
const oldWeb: RepositoryRef = { ...web, host: 'old.example.com' };
const migration: Migration = {
  host: 'new.ghe.com',
  from: '2026-03-10',
  former: [{ host: 'old.example.com', until: '2026-03-07' }],
};

function world() {
  const source = new InMemoryPullRequestSource();
  source.set(oldWeb, []);
  const store = new InMemoryExportStore();
  const runners = composeRunners({
    pullRequests: source,
    repositories: locatorOf('/work', (paths = []) =>
      paths.map((path) => ({ path, repository: path === 'api' ? api : web })),
    ),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: ['github.com'] }),
    readMigrations: (path) => Promise.resolve(path === 'config/moves.yaml' ? [] : store.declared([migration])),
    exportStore: () => store,
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-06-20T10:00:00Z'),
  });
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(['migration', 'export', ...args], runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return { source, run };
}

test('exportSaysWhatItSavedAndDidNotFind', async () => {
  const outcome = await world().run('--repos', 'web,api');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'team/web: saved old.example.com/team/web, 0 merged pull requests through 2026-03-07, to exports/old.example.com/team/web.json\n' +
      'team/api: old.example.com/team/api was not found\n' +
      'Saved 1, skipped 0, not found 1, failed 0\n',
  });
});

test('aRerunSaysWhatItSkipped', async () => {
  const { run } = world();
  await run('--repos', 'web');

  const rerun = await run('--repos', 'web');

  expect(rerun.stdout).toBe(
    'team/web: skipped old.example.com/team/web, already recorded (--force exports it again)\nSaved 0, skipped 1, not found 0, failed 0\n',
  );
});

test('forceExportsAgain', async () => {
  const { run } = world();
  await run('--repos', 'web');

  const forced = await run('--repos', 'web', '--force');

  expect(forced.stdout).toContain('Saved 1, skipped 0');
});

test('aFailedExportIsReportedAndExitsWithTheDataError', async () => {
  const { source, run } = world();
  source.failRepository(oldWeb, new DataError('rate limit'));

  const outcome = await run('--repos', 'web');

  expect(outcome).toEqual({
    code: 2,
    stdout:
      'team/web: failed to export old.example.com/team/web: rate limit\nSaved 0, skipped 0, not found 0, failed 1\n',
    stderr: 'error: 1 former repository could not be exported\n',
  });
});

test('severalFailuresAreCounted', async () => {
  const { source, run } = world();
  source.failWith(new DataError('rate limit'));

  const outcome = await run('--repos', 'web,api');

  expect(outcome.stderr).toBe('error: 2 former repositories could not be exported\n');
});

test('theMigrationFlagNamesTheFile', async () => {
  const outcome = await world().run('--repos', 'web', '--migration', 'config/moves.yaml');

  expect(outcome.stderr).toContain('No migration is declared');
});

test.each([[[]], [['--repos', ',']]])('exportWithoutRepositoriesIsAUsageError %#', async (args) => {
  const outcome = await world().run(...args);

  expect([outcome.code, outcome.stderr]).toEqual([1, expect.stringContaining('--repos')]);
});
