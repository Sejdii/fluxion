import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitHistorySource } from '@fluxion/git-history/adapters';
import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { InMemorySprintSetting } from '@fluxion/insight';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';

const acme = (name: string) => ({ path: name, repository: { host: 'gitlab.com', owner: 'acme', name } });
const MARCH_TO_MAY = ['--since', '2026-03-01', '--until', '2026-05-20'];
let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

function totalLines(args: string[], repositories: string[] = ['app'], sprint = new InMemorySprintSetting()) {
  const locator = locatorOf(sandbox.root, (paths = repositories) => paths.map(acme));
  const dependencies = composeCli(adaptersOver({ gitHistory: gitHistorySource, repositories: locator, sprint }));
  return outcomeOf(dependencies, ['git', 'totalLines', 'total', ...args]);
}

async function rowsOf(args: string[], repositories?: string[], sprint?: InMemorySprintSetting) {
  const { stdout } = await totalLines([...args, '--json'], repositories, sprint);
  const { rows } = JSON.parse(stdout) as { rows: { period: string; value?: number; change?: number }[] };
  return rows.map(({ period, value, change }) => [period, value, change]);
}

test('eachPeriodShowsTheSizeAtItsEndAndTheNetChange', async () => {
  const app = sandbox
    .repository('app')
    .commit({ on: '2026-02-10T10:00:00Z', files: { 'a.txt': 10 } })
    .commit({ on: '2026-03-02T10:00:00Z', files: { 'b.txt': 5 } });
  app.commit({ on: '2026-05-04T10:00:00Z', files: { 'a.txt': 4 } });

  const outcome = await totalLines(['monthly', ...MARCH_TO_MAY]);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout:
      'period                 totalLines (lines)  change\n' +
      '2026-03                15                  +5\n' +
      '2026-04                15                  0\n' +
      '2026-05 (in progress)  9                   -6\n',
  });
});

test('theJsonCarriesTheSameValues', async () => {
  sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });

  const rows = await rowsOf(['monthly', '--since', '2026-03-01', '--until', '2026-04-30']);

  expect(rows).toEqual([
    ['2026-03', 3, 3],
    ['2026-04', 3, 0],
  ]);
});

test('aBranchCountsInThePeriodOfItsMergeCommit', async () => {
  sandbox
    .repository('app')
    .commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } })
    .branch('feature')
    .commit({ on: '2026-03-03T10:00:00Z', files: { 'b.txt': 2 } })
    .switchTo('main')
    .merge('feature', { on: '2026-04-04T10:00:00Z' });

  const rows = await rowsOf(['monthly', '--since', '2026-03-01', '--until', '2026-04-30']);

  expect(rows).toEqual([
    ['2026-03', 3, 3],
    ['2026-04', 5, 2],
  ]);
});

test('aPeriodBeforeTheFirstCommitHasNoValue', async () => {
  sandbox.repository('app').commit({ on: '2026-04-02T10:00:00Z', files: { 'a.txt': 3 } });

  const outcome = await totalLines(['monthly', '--since', '2026-03-01', '--until', '2026-04-30']);

  expect(outcome.stdout).toBe(
    'period   totalLines (lines)  change\n' + '2026-03  -                   -\n' + '2026-04  3                   +3\n',
  );
});

test('selectedRepositoriesAreSummedAndALaterOneAddsNothingUntilItStarts', async () => {
  sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });
  sandbox.repository('api').commit({ on: '2026-04-02T10:00:00Z', files: { 'b.txt': 2 } });

  const rows = await rowsOf(['monthly', '--since', '2026-03-01', '--until', '2026-04-30'], ['app', 'api']);

  expect(rows).toEqual([
    ['2026-03', 3, 3],
    ['2026-04', 5, 2],
  ]);
});

test('onlyTheReposAskedForAreCounted', async () => {
  sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });
  sandbox.repository('api').commit({ on: '2026-03-02T10:00:00Z', files: { 'b.txt': 2 } });

  const rows = await rowsOf(['overall', '--repos', 'api'], ['app', 'api']);

  expect(rows).toEqual([['overall', 2, 2]]);
});

test('theTotalIsTheSizeOfTheTrackedTextFiles', async () => {
  const app = sandbox.repository('app');
  writeFileSync(join(app.directory, 'image.png'), 'a\0\nb\n');
  app.git('add', '--', 'image.png');
  app.commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });
  writeFileSync(join(app.directory, 'untracked.txt'), 'line\n');

  const rows = await rowsOf(['overall']);

  expect(rows).toEqual([['overall', 3, 3]]);
});

test('sprintsShowTheSizeAtTheEndOfEachSprint', async () => {
  sandbox
    .repository('app')
    .commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } })
    .commit({ on: '2026-03-16T10:00:00Z', files: { 'b.txt': 2 } });
  const range = ['--since', '2026-03-02', '--until', '2026-03-29'];
  const sprint = new InMemorySprintSetting();
  await sprint.set({ start: '2026-03-02', end: '2026-03-15' });

  const rows = await rowsOf(['sprint', ...range], undefined, sprint);

  expect(rows).toEqual([
    ['2026-03-02', 3, 3],
    ['2026-03-16', 5, 2],
  ]);
});

test('theWorkScheduleTimeZoneDecidesThePeriodOfACommit', async () => {
  sandbox.repository('app').commit({ on: '2026-03-31T23:00:00Z', files: { 'a.txt': 3 } });
  const range = ['--since', '2026-03-01', '--until', '2026-04-30'];

  const rows = await rowsOf(['monthly', ...range, '--timezone', 'Europe/Warsaw']);

  expect(rows).toEqual([
    ['2026-03', undefined, undefined],
    ['2026-04', 3, 3],
  ]);
});

test('aShallowCloneGivesExactSizesAndTheShallowNote', async () => {
  const origin = sandbox
    .repository('origin')
    .commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } })
    .commit({ on: '2026-04-02T10:00:00Z', files: { 'b.txt': 2 } });
  const url = pathToFileURL(origin.directory).href;
  execFileSync('git', ['clone', '-q', '--depth', '1', url, sandbox.path('app')], { env: sandbox.env, stdio: 'pipe' });

  const outcome = await totalLines(['overall']);

  expect(outcome.stdout).toContain('overall  5');
  expect(outcome.stderr).toBe(
    'note: acme/app is a shallow clone: history before 2026-04-02, its oldest commit present, is incomplete, so earlier periods are not a quiet start\n',
  );
});

test('totalLinesHasNoDailyRate', async () => {
  sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });
  const dependencies = composeCli(adaptersOver({ repositories: locatorOf(sandbox.root, () => [acme('app')]) }));

  const outcome = await outcomeOf(dependencies, ['git', 'totalLines', 'perDay', 'monthly']);

  expect(outcome.stderr).toBe('error: Metric "totalLines" does not support statistic "perDay". Allowed: total\n');
});

test('aRangeBeforeTheFirstCommitStillHasTheChangeColumn', async () => {
  sandbox.repository('app').commit({ on: '2026-04-02T10:00:00Z', files: { 'a.txt': 3 } });

  const outcome = await totalLines(['monthly', '--since', '2026-03-01', '--until', '2026-03-31']);

  expect(outcome.stdout).toBe('period   totalLines (lines)  change\n' + '2026-03  -                   -\n');
});
