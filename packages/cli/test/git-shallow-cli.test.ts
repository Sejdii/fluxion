import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type CommitActivity,
  type RepositoryRef,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const app: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'app' };
const lib: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'lib' };

const checkouts = [
  { path: 'app', repository: app },
  { path: 'lib', repository: lib },
];

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions, isRevert: false };
}

function world() {
  const history = new InMemoryGitHistorySource();
  const runners = composeRunners({
    pullRequests: new InMemoryPullRequestSource(),
    gitHistory: history,
    repositories: locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path))),
    githubAccess: () => Promise.resolve({ state: 'missing' }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  });
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return { history, run };
}

function shallowWorld() {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2), commit('2026-03-20T10:00:00Z', 5, 5)]);
  history.set('/work/lib', [commit('2026-03-11T10:00:00Z', 1, 1)]);
  history.markShallow('/work/app');
  return {
    run: () => run('git', 'linesChanged', 'total', 'overall', '--since', '2026-03-01', '--until', '2026-03-31'),
  };
}

test('aShallowRepositoryIsNotedWithItsOldestCommitDate', async () => {
  const { run } = shallowWorld();

  const outcome = await run();

  expect(outcome.stderr).toBe(
    'note: acme/app is a shallow clone: history before 2026-03-10, its oldest commit present, is incomplete, so earlier periods are not a quiet start\n',
  );
});

test('aShallowRepositoryStillGetsItsTable', async () => {
  const { run } = shallowWorld();

  const outcome = await run();

  expect(outcome.code).toBe(0);
  expect(outcome.stdout).toContain('overall');
});

test('noNoteIsPrintedForARepositoryThatIsNotShallow', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);

  const outcome = await run('git', 'linesChanged', 'total', 'overall', '--repos', 'app');

  expect(outcome.stderr).toBe('');
});

test('theJsonOutputCarriesTheShallowNotes', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);
  history.markShallow('/work/app');

  const outcome = await run('git', 'linesChanged', 'total', 'overall', '--repos', 'app', '--json');

  expect(JSON.parse(outcome.stdout).shallowNotes).toEqual([
    {
      repository: 'acme/app',
      oldestCommit: '2026-03-10',
      text: expect.stringContaining('acme/app is a shallow clone'),
    },
  ]);
});
