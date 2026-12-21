import {
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
  type CommitActivity,
  type PullRequestActivity,
  type SprintSetting,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };
const ann = { login: 'ann', isBot: false };
const bob = { login: 'bob', isBot: false };
const TWO_WEEKS = new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' });

function pullRequest(number: number, mergedAt: string): PullRequestActivity {
  return {
    number,
    author: ann,
    createdAt: '2026-01-01T00:00:00Z',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [{ actor: bob, at: '2026-01-02T00:00:00Z' }],
    reviewComments: [],
    reviews: [],
  };
}

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false };
}

function adaptersOver(source: InMemoryPullRequestSource, history: InMemoryGitHistorySource, sprint: SprintSetting) {
  return {
    pullRequests: source,
    gitHistory: history,
    repositories: locatorOf('/work', () => [checkout]),
    githubAccess: () => Promise.resolve({ state: 'missing' as const }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint,
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
}

function world(sprint: SprintSetting = new InMemorySprintSetting()) {
  const source = new InMemoryPullRequestSource();
  const history = new InMemoryGitHistorySource();
  const runners = composeRunners(adaptersOver(source, history, sprint));
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return {
    sprint,
    run,
    merged: (...dates: string[]) =>
      source.set(
        checkout.repository,
        dates.map((date, index) => pullRequest(index + 1, `${date}T12:00:00Z`)),
      ),
    committed: (...instants: string[]) => history.set('/work/app', instants.map(commit)),
  };
}

test('withNoSprintSetItSaysHowToSetOne', async () => {
  expect(await world().run('sprint')).toEqual({
    code: 0,
    stderr: '',
    stdout: 'No sprint is set. Run fluxion sprint set <start> <end>\n',
  });
});

test('settingASprintStoresItAndShowsTheCurrentSprintInFull', async () => {
  const { sprint, run } = world();

  const outcome = await run('sprint', 'set', '2026-05-04', '2026-05-15');

  expect({ outcome, stored: await sprint.get() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout:
        'Sprint is now set.\nSprint: 2026-05-04 to 2026-05-15, repeating every 14 days\n' +
        'Current sprint: 2026-05-18 to 2026-05-31\n',
    },
    stored: { start: '2026-05-04', end: '2026-05-15' },
  });
});

test('sprintShowsTheSettingAndTheCurrentSprint', async () => {
  expect((await world(TWO_WEEKS).run('sprint')).stdout).toBe(
    'Sprint: 2026-05-04 to 2026-05-15, repeating every 14 days\nCurrent sprint: 2026-05-18 to 2026-05-31\n',
  );
});

test('aSprintInTheFutureCanBeGiven', async () => {
  const outcome = await world().run('sprint', 'set', '2026-08-03', '2026-08-14');

  expect(outcome.stdout).toContain('Current sprint: 2026-05-11 to 2026-05-24');
});

test('aSingleDaySprintIsRoundedUpToAWeek', async () => {
  const outcome = await world().run('sprint', 'set', '2026-05-20', '2026-05-20');

  expect(outcome.stdout).toContain('repeating every 7 days\nCurrent sprint: 2026-05-20 to 2026-05-26');
});

test('anEndBeforeTheStartIsAUsageErrorAndStoresNothing', async () => {
  const { sprint, run } = world();

  const outcome = await run('sprint', 'set', '2026-05-15', '2026-05-04');

  expect({ outcome, stored: await sprint.get() }).toEqual({
    outcome: { code: 1, stdout: '', stderr: 'error: The sprint end 2026-05-04 is before its start 2026-05-15\n' },
    stored: undefined,
  });
});

test('anInvalidDateIsAUsageError', async () => {
  const outcome = await world().run('sprint', 'set', '2026-02-30', '2026-03-10');

  expect(outcome).toEqual({ code: 1, stdout: '', stderr: 'error: Invalid date "2026-02-30". Use YYYY-MM-DD\n' });
});

test('resetRemovesTheSprint', async () => {
  const { sprint, run } = world(new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' }));

  const outcome = await run('sprint', 'reset');

  expect({ outcome, stored: await sprint.get() }).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'Sprint is removed.\n' },
    stored: undefined,
  });
});

test.each([
  ['pr', 'commentedPrs', 'share'],
  ['git', 'commits', 'total'],
])('aSprintQueryOf%s%sWithNoSprintSetNamesTheCommandToSetOne', async (family, metric, statistic) => {
  const outcome = await world().run(family, metric, statistic, 'sprint');

  expect(outcome).toEqual({
    code: 1,
    stdout: '',
    stderr: 'error: No sprint is set. Run fluxion sprint set <start> <end> first\n',
  });
});

test('pullRequestsAreGroupedPerSprintLabelledByStartDateBeforeAndAfterTheGivenOne', async () => {
  const { run, merged } = world(TWO_WEEKS);
  merged('2026-04-22', '2026-05-10', '2026-05-17', '2026-05-19');

  const outcome = await run('pr', 'commentedPrs', 'share', 'sprint', '--since', '2026-04-20', '--until', '2026-05-20');

  expect(outcome.stdout).toBe(
    [
      'period                    commentedPrs (share)  n',
      '2026-04-20                100.0% (low n)        1',
      '2026-05-04                100.0% (low n)        2',
      '2026-05-18 (in progress)  100.0% (low n)        1',
      '',
    ].join('\n'),
  );
});

test('theJsonRowsAreLabelledByStartDate', async () => {
  const { run, merged } = world(TWO_WEEKS);
  merged('2026-05-10');

  const outcome = await run(
    'pr',
    'commentedPrs',
    'share',
    'sprint',
    '--since',
    '2026-05-04',
    '--until',
    '2026-05-17',
    '--json',
  );

  expect(JSON.parse(outcome.stdout).rows.map(({ period }: { period: string }) => period)).toEqual(['2026-05-04']);
});

test('withoutSinceItCoversTwelveSprintsEndingWithTheOneContainingToday', async () => {
  const { run } = world(TWO_WEEKS);

  const outcome = await run('pr', 'commentedPrs', 'share', 'sprint', '--json');

  const periods = JSON.parse(outcome.stdout).rows.map(({ period }: { period: string }) => period);
  expect(periods).toHaveLength(12);
  expect([periods[0], periods[11]]).toEqual(['2025-12-15', '2026-05-18']);
});

test('withoutSinceTheLastSprintIsTheOneContainingUntil', async () => {
  const { run } = world(TWO_WEEKS);

  const outcome = await run('pr', 'commentedPrs', 'share', 'sprint', '--until', '2026-03-10', '--json');

  const periods = JSON.parse(outcome.stdout).rows.map(({ period }: { period: string }) => period);
  expect([periods.length, periods.at(-1)]).toEqual([12, '2026-03-09']);
});

test('aSprintCutOffByTheRangeIsPartialAsAWeekIs', async () => {
  const { run } = world(TWO_WEEKS);

  const outcome = await run(
    'pr',
    'commentedPrs',
    'share',
    'sprint',
    '--since',
    '2026-05-06',
    '--until',
    '2026-05-25',
    '--json',
  );

  const rows = JSON.parse(outcome.stdout).rows;
  expect(rows.map(({ period, inProgress }: { period: string; inProgress?: true }) => [period, inProgress])).toEqual([
    ['2026-05-04', undefined],
    ['2026-05-18', true],
  ]);
});

test('commitsAreGroupedPerSprintToo', async () => {
  const { run, committed } = world(TWO_WEEKS);
  committed('2026-05-05T10:00:00Z', '2026-05-16T10:00:00Z', '2026-05-18T10:00:00Z');

  const outcome = await run('git', 'commits', 'total', 'sprint', '--since', '2026-05-04', '--until', '2026-05-31');

  expect(outcome.stdout).toBe(
    'period                    commits  n\n2026-05-04                2        2\n2026-05-18 (in progress)  1        1\n',
  );
});

test('sprintBoundariesAreCalendarDatesInTheWorkScheduleTimeZone', async () => {
  const { run, committed } = world(TWO_WEEKS);
  committed('2026-05-17T23:30:00Z');

  const args = ['git', 'commits', 'total', 'sprint', '--since', '2026-05-04', '--until', '2026-05-31'];
  const inUtc = await run(...args);
  const inAuckland = await run(...args, '--timezone', 'Pacific/Auckland');

  expect([inUtc.stdout, inAuckland.stdout]).toEqual([
    'period                    commits  n\n2026-05-04                1        1\n2026-05-18 (in progress)  0        0\n',
    'working time: mon,tue,wed,thu,fri 09:00-17:00 Pacific/Auckland\nperiod                    commits  n\n2026-05-04                0        0\n2026-05-18 (in progress)  1        1\n',
  ]);
});
