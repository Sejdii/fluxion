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

test('printsTheTotalsOfEveryMonthWithAddedDeletedAndChanged', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2), commit('2026-03-20T10:00:00Z', 5, 5)]);
  history.set('/work/lib', []);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'monthly',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-04-30',
  );

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'period   linesChanged (lines)  added  deleted  n\n2026-03  22                    15     7        2\n2026-04  0                     0      0        0\n',
  });
});

test('poolsTheTotalsOverEverySelectedRepository', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);
  history.set('/work/lib', [commit('2026-03-11T10:00:00Z', 1, 1)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'monthly',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows).toEqual([
    { period: '2026-03', n: 2, value: 14, added: 11, deleted: 3, changed: 14 },
  ]);
});

test('partAddedMakesTheAddedLinesTheHeadline', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'monthly',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
    '--part',
    'added',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows[0]).toEqual({
    period: '2026-03',
    n: 1,
    value: 10,
    added: 10,
    deleted: 2,
    changed: 12,
  });
});

test('partDeletedMakesTheDeletedLinesTheHeadline', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'monthly',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
    '--part',
    'deleted',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows[0].value).toBe(2);
});

test('anUnknownPartIsAUsageError', async () => {
  const { run } = world();

  const outcome = await run('git', 'linesChanged', 'total', 'monthly', '--part', 'everything');

  expect(outcome).toMatchObject({ code: 1, stderr: expect.stringContaining('everything') });
});

test('aMedianIsNotOffered', async () => {
  const { run } = world();

  const outcome = await run('git', 'linesChanged', 'median', 'monthly');

  expect(outcome).toMatchObject({ code: 1, stderr: expect.stringContaining('Allowed: total, perDay') });
});

test('commitsOutsideTheRangeAreLeftOut', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-02-28T23:00:00Z', 100, 0), commit('2026-03-01T00:00:00Z', 1, 0)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'overall',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows[0]).toMatchObject({ n: 1, value: 1 });
});

test('aCommitBelongsToTheDayOfItsCommitterDateInTheWorkScheduleTimeZone', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T23:30:00Z', 4, 0)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'daily',
    '--repos',
    'app',
    '--since',
    '2026-03-10',
    '--until',
    '2026-03-11',
    '--timezone',
    'Europe/Warsaw',
    '--json',
  );

  expect(
    JSON.parse(outcome.stdout).rows.map(({ period, value }: { period: string; value: number }) => [period, value]),
  ).toEqual([
    ['2026-03-10', 0],
    ['2026-03-11', 4],
  ]);
});

test('aCommitOnANonWorkingDayGoesToTheClosestWorkingDayBefore', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-14T10:00:00Z', 7, 0)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'total',
    'daily',
    '--repos',
    'app',
    '--since',
    '2026-03-09',
    '--until',
    '2026-03-15',
    '--timezone',
    'UTC',
    '--json',
  );

  const rows: { period: string; value: number }[] = JSON.parse(outcome.stdout).rows;
  expect(rows.filter(({ value }) => value > 0)).toEqual([expect.objectContaining({ period: '2026-03-13', value: 7 })]);
});

test('anUnavailableGroupFailsWithTheReasonNamingTheRepository', async () => {
  const { history, run } = world();
  history.set('/work/app', []);

  const outcome = await run('git', 'linesChanged', 'total', 'monthly', '--repos', 'app');

  expect(outcome).toEqual({
    code: 2,
    stdout: '',
    stderr: expect.stringContaining('acme/app has no commits'),
  });
});

test('aRepositoryWithoutADefaultBranchIsNamedInTheError', async () => {
  const { history, run } = world();
  history.failWith('/work/lib', 'noDefaultBranch');

  const outcome = await run('git', 'linesChanged', 'total', 'monthly', '--repos', 'lib');

  expect(outcome).toMatchObject({ code: 2, stderr: expect.stringContaining('acme/lib has no default branch') });
});

test('helpListsLinesChangedAsATotalApartFromPrSize', async () => {
  const { run } = world();

  const outcome = await run('git', '--help');

  expect(outcome.stdout).toContain('linesChanged');
  expect(outcome.stdout).toContain('statistics: total, perDay');
});
