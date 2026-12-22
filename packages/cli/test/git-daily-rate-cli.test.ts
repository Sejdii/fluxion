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

test('perDayPrintsTheDailyRateWithOneDecimalAndTheLinesPerDayUnit', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 0)]);
  history.set('/work/lib', []);

  const outcome = await run(
    'git',
    'linesChanged',
    'perDay',
    'monthly',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
  );

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'period   linesChanged (lines/day)  added  deleted  n\n2026-03  0.3                       10     0        1\n',
  });
});

test('perDayCountsOnlyTheWorkingDaysWhenAWorkScheduleIsSet', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 44, 0)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'perDay',
    'monthly',
    '--repos',
    'app',
    '--since',
    '2026-03-01',
    '--until',
    '2026-03-31',
    '--timezone',
    'UTC',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows[0]).toMatchObject({ value: 2 });
});

test('perDayFollowsThePart', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 31, 62)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'perDay',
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

  expect(JSON.parse(outcome.stdout).rows[0]).toMatchObject({ value: 2, added: 31, deleted: 62, changed: 93 });
});

test('aRangeWithoutWorkingDaysSaysWhyThereIsNoRate', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-01-01T10:00:00Z', 1, 1)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'perDay',
    'overall',
    '--repos',
    'app',
    '--since',
    '2026-03-07',
    '--until',
    '2026-03-08',
    '--timezone',
    'UTC',
  );

  expect(outcome.code).toBe(0);
  expect(outcome.stdout).toBe(
    'working time: mon,tue,wed,thu,fri 09:00-17:00 UTC\nperiod   linesChanged (lines/day)  added  deleted  n\noverall  -                         0      0        0\n',
  );
  expect(outcome.stderr).toBe('note: no working days in this range, so there is no daily rate\n');
});

test('aPeriodWithoutWorkingDaysIsExplainedToo', async () => {
  const { history, run } = world();
  history.set('/work/app', [commit('2026-01-01T10:00:00Z', 1, 1)]);

  const outcome = await run(
    'git',
    'linesChanged',
    'perDay',
    'weekly',
    '--repos',
    'app',
    '--since',
    '2026-03-07',
    '--until',
    '2026-03-15',
    '--timezone',
    'UTC',
  );

  expect(outcome.stderr).toBe('note: periods marked - have no working days, so they have no daily rate\n');
});
