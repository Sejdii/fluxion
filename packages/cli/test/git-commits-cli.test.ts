import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gitHistorySource } from '@fluxion/adapters';
import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemorySprintSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
} from '@fluxion/core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const checkout = { path: 'app', repository: { host: 'gitlab.com', owner: 'acme', name: 'app' } };
const MARCH = ['--since', '2026-03-01', '--until', '2026-03-31'];

let workDir: string;
let repoDir: string;

function git(date: string, ...args: string[]): void {
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  execFileSync('git', ['-c', 'user.name=Ann', '-c', 'user.email=ann@example.com', ...args], { cwd: repoDir, env });
}

function commitFile(date: string, file: string, lines: number, ...args: string[]): void {
  writeFileSync(join(repoDir, file), 'line\n'.repeat(lines));
  git(date, 'add', file);
  git(date, 'commit', '-q', '-m', file, ...args);
}

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'fluxion-commits-'));
  repoDir = join(workDir, 'app');
  execFileSync('git', ['init', '-q', repoDir]);
  git('2026-03-01T10:00:00Z', 'symbolic-ref', 'HEAD', 'refs/heads/main');
  commitFile('2026-03-02T10:00:00Z', 'a.txt', 3);
  git('2026-03-03T10:00:00Z', 'checkout', '-q', '-b', 'feature');
  commitFile('2026-03-03T10:00:00Z', 'b.txt', 2, '--author', 'renovate[bot] <bot@example.com>');
  git('2026-03-04T10:00:00Z', 'checkout', '-q', 'main');
  git('2026-03-04T10:00:00Z', 'merge', '-q', '--no-ff', '-m', 'merge feature', 'feature');
});

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

async function run(...args: string[]) {
  const runners = composeRunners({
    pullRequests: new InMemoryPullRequestSource(),
    gitHistory: gitHistorySource,
    repositories: locatorOf(workDir, () => [checkout]),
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
  const outcome = { code: -1, stdout: '', stderr: '' };
  outcome.code = await runCli(args, runners, {
    stdout: (text) => (outcome.stdout += text),
    stderr: (text) => (outcome.stderr += text),
  });
  return outcome;
}

test('totalLeavesMergeCommitsOutAndCountsBotCommits', async () => {
  const outcome = await run('git', 'commits', 'total', 'monthly', ...MARCH);

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'period   commits  n\n2026-03  2        2\n' });
});

test('theJsonRowsCarryNoLineFields', async () => {
  const outcome = await run('git', 'commits', 'total', 'monthly', ...MARCH, '--json');

  expect(JSON.parse(outcome.stdout).rows).toEqual([{ period: '2026-03', n: 2, value: 2 }]);
});

test('mergeCommitsAreLeftOutOfTheNOfLinesChangedWhoseTotalsStayTheSame', async () => {
  const outcome = await run('git', 'linesChanged', 'total', 'monthly', ...MARCH, '--json');

  expect(JSON.parse(outcome.stdout).rows[0]).toMatchObject({ n: 2, value: 5 });
});

test('perDayPrintsTheDailyRateWithTwoDecimalsAndTheCommitsPerDayUnit', async () => {
  const outcome = await run('git', 'commits', 'perDay', 'monthly', ...MARCH);

  expect(outcome.stdout).toBe('period   commits (commits/day)  n\n2026-03  0.06                   2\n');
});

test('perDayCountsOnlyTheWorkingDaysWhenAWorkScheduleIsSet', async () => {
  const outcome = await run('git', 'commits', 'perDay', 'monthly', ...MARCH, '--timezone', 'UTC', '--json');

  expect(JSON.parse(outcome.stdout).rows[0].value).toBe(2 / 22);
});

test('aRangeWithoutWorkingDaysSaysWhyThereIsNoRate', async () => {
  const weekend = ['--since', '2026-03-07', '--until', '2026-03-08', '--timezone', 'UTC'];
  const outcome = await run('git', 'commits', 'perDay', 'overall', ...weekend);

  expect(outcome.code).toBe(0);
  expect(outcome.stderr).toBe('note: no working days in this range, so there is no daily rate\n');
});

test('partIsAUsageErrorForCommits', async () => {
  const outcome = await run('git', 'commits', 'total', 'monthly', '--part', 'added');

  expect(outcome).toMatchObject({ code: 1, stdout: '', stderr: expect.stringContaining('--part') });
});

test('aStatisticCommitsDoesNotHaveIsAUsageError', async () => {
  const outcome = await run('git', 'commits', 'median', 'monthly');

  expect(outcome).toMatchObject({ code: 1, stderr: expect.stringContaining('Allowed: total, perDay') });
});

test('anUnknownMetricIsAUsageErrorNamingTheAvailableOnes', async () => {
  const outcome = await run('git', 'commit', 'total', 'monthly');

  expect(outcome).toMatchObject({ code: 1, stderr: expect.stringContaining('Available: linesChanged, commits') });
});

test('helpListsCommits', async () => {
  const outcome = await run('git', '--help');

  expect(outcome.stdout).toMatch(/\n {2}commits\s+Commits .*statistics: total, perDay/);
});
