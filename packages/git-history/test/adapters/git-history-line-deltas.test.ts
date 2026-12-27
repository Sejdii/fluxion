import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gitSandbox, type GitSandbox, type TestRepo } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { gitHistorySource } from '../../src/adapters/git-history-source.ts';

const GITLINK = `160000,${'1'.repeat(40)}`;
let sandbox: GitSandbox;
let repo: TestRepo;

beforeEach(() => {
  sandbox = gitSandbox();
  repo = sandbox.repository();
});

afterEach(() => sandbox.remove());

function commitContent(files: Record<string, string>): void {
  for (const [file, content] of Object.entries(files)) {
    writeFileSync(join(repo.directory, file), content);
    repo.git('add', '--', file);
  }
  repo.commit();
}

async function deltas(): Promise<[number, number][]> {
  const newestFirst = await gitHistorySource.defaultBranchLineDeltas(sandbox.root);
  return newestFirst.map(({ additions, deletions }) => [additions, deletions]);
}

test('aLastLineWithoutANewlineCounts', async () => {
  commitContent({ 'a.txt': 'a\nb' });

  expect(await deltas()).toEqual([[2, 0]]);
});

test('aBinaryFileCountsNothing', async () => {
  commitContent({ 'image.png': 'a\0\nb\n' });

  expect(await deltas()).toEqual([[0, 0]]);
});

test('aBinaryFileThatAnAttributeCallsTextStillCountsNothing', async () => {
  commitContent({ '.gitattributes': '*.dat diff\n' });
  commitContent({ 'blob.dat': 'a\0\nb\nc\n' });

  expect(await deltas()).toEqual([
    [0, 0],
    [1, 0],
  ]);
});

test('aTextFileThatAnAttributeHidesStillCounts', async () => {
  commitContent({ '.gitattributes': '*.lock -diff\n' });
  commitContent({ 'yarn.lock': 'a\n\nb\n' });

  expect(await deltas()).toEqual([
    [3, 0],
    [1, 0],
  ]);
});

test('aTextFileThatTurnsBinaryLosesItsLines', async () => {
  commitContent({ 'a.txt': 'a\nb\nc\n' });
  commitContent({ 'a.txt': 'a\0' });

  expect((await deltas())[0]).toEqual([0, 3]);
});

test('aBinaryFileThatTurnsIntoTextGainsItsLines', async () => {
  commitContent({ 'a.txt': 'a\0' });
  commitContent({ 'a.txt': 'a\nb\n' });

  expect((await deltas())[0]).toEqual([2, 0]);
});

test('aDeletedFileLosesItsLines', async () => {
  commitContent({ 'a.txt': 'a\nb\n' });
  rmSync(join(repo.directory, 'a.txt'));
  repo.git('add', '--all');
  repo.commit();

  expect((await deltas())[0]).toEqual([0, 2]);
});

test('aSubmoduleThatReplacesAFileCountsNothing', async () => {
  commitContent({ lib: 'a\nb\n' });
  repo.git('rm', '-q', '--cached', 'lib');
  repo.git('update-index', '--add', '--cacheinfo', `${GITLINK},lib`);
  repo.commit();

  expect((await deltas())[0]).toEqual([0, 2]);
});

test('aFileThatReplacesASubmoduleCountsOnlyItsOwnLines', async () => {
  repo.git('update-index', '--add', '--cacheinfo', `${GITLINK},lib`);
  repo.commit();
  repo.git('rm', '-q', '--cached', 'lib');
  commitContent({ lib: 'a\nb\n' });

  expect((await deltas())[0]).toEqual([2, 0]);
});
