import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gitHistorySource } from '@fluxion/git-history/adapters';
import { gitSandbox, type GitSandbox, type TestRepo } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeCli } from '../../src/composition.ts';
import { adaptersOver } from '../adapters-over.ts';
import { locatorOf } from '../fake-locator.ts';
import { outcomeOf } from '../run-cli.ts';

const acme = (name: string) => ({ path: name, repository: { host: 'gitlab.com', owner: 'acme', name } });
const MARCH_TO_MAY = ['--since', '2026-03-01', '--until', '2026-05-20'];
let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

function totalLines(args: string[], repositories: string[] = ['app']) {
  const locator = locatorOf(sandbox.root, (paths = repositories) => paths.map(acme));
  const dependencies = composeCli(adaptersOver({ gitHistory: gitHistorySource, repositories: locator }));
  return outcomeOf(dependencies, ['git', 'totalLines', 'total', ...args]);
}

async function rowsOf(args: string[], repositories?: string[]) {
  const { stdout } = await totalLines([...args, '--json'], repositories);
  const { rows } = JSON.parse(stdout) as { rows: { period: string; value: number | null; change: number | null }[] };
  return rows.map(({ period, value, change }) => [period, value, change]);
}

function commitBytes(repo: TestRepo, file: string, bytes: string, on: string): void {
  writeFileSync(join(repo.directory, file), bytes);
  repo.git('add', '--force', '--', file);
  repo.commit({ on });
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
  writeFileSync(join(app.directory, 'untracked.txt'), 'line\n');
  commitBytes(app, 'no-final-newline.txt', 'a\nb', '2026-03-02T10:00:00Z');
  commitBytes(app, '.gitattributes', '*.lock -diff\n', '2026-03-02T10:00:00Z');
  commitBytes(app, 'yarn.lock', 'a\n\nb\n', '2026-03-02T10:00:00Z');
  commitBytes(app, 'image.png', 'a\0\nb\n', '2026-03-02T10:00:00Z');

  const rows = await rowsOf(['overall']);

  expect(rows).toEqual([['overall', 6, 6]]);
});

test('aFileThatTurnsBinaryOrBackToTextKeepsTheTotalExact', async () => {
  const app = sandbox.repository('app');
  commitBytes(app, 'to-binary.txt', 'a\nb\nc\n', '2026-03-02T10:00:00Z');
  commitBytes(app, 'to-text.txt', 'a\0', '2026-03-02T10:00:00Z');
  commitBytes(app, 'to-binary.txt', 'a\0', '2026-04-02T10:00:00Z');
  commitBytes(app, 'to-text.txt', 'a\nb\n', '2026-04-02T10:00:00Z');

  const rows = await rowsOf(['monthly', '--since', '2026-03-01', '--until', '2026-04-30']);

  expect(rows).toEqual([
    ['2026-03', 3, 3],
    ['2026-04', 2, -1],
  ]);
});

test('aDeletedFileLeavesTheTotal', async () => {
  const app = sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3, 'b.txt': 2 } });
  rmSync(join(app.directory, 'a.txt'));
  app.git('add', '--all');
  app.commit({ on: '2026-04-02T10:00:00Z' });

  const rows = await rowsOf(['monthly', '--since', '2026-04-01', '--until', '2026-04-30']);

  expect(rows).toEqual([['2026-04', 2, -3]]);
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
