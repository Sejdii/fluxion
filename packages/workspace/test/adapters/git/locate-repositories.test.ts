import { mkdirSync } from 'node:fs';
import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { locateRepositories } from '../../../src/adapters/index.js';

let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

function names(refs: { name: string }[]): string[] {
  return refs.map((ref) => ref.name.replace('acme/', '')).sort();
}

test('insideARepositoryUsesThatRepositoryFromASubfolder', async () => {
  sandbox.acmeRepository('app');
  mkdirSync(sandbox.path('app/src'));

  const result = await locateRepositories(sandbox.path('app/src'));

  expect(names(result)).toEqual(['app']);
});

test('inAFolderScansDownwardForRepositories', async () => {
  sandbox.acmeRepository('one');
  sandbox.acmeRepository('group/two');

  const result = await locateRepositories(sandbox.root);

  expect(names(result)).toEqual(['group-two', 'one']);
});

test('scanStopsAtTheFirstGitFolder', async () => {
  sandbox.acmeRepository('outer');
  sandbox.acmeRepository('outer/inner');

  const result = await locateRepositories(sandbox.root);

  expect(names(result)).toEqual(['outer']);
});

test('scanSkipsHiddenFoldersAndNodeModules', async () => {
  sandbox.acmeRepository('visible');
  sandbox.acmeRepository('.hidden/repo');
  sandbox.acmeRepository('node_modules/pkg');

  const result = await locateRepositories(sandbox.root);

  expect(names(result)).toEqual(['visible']);
});

test('folderWithoutRepositoriesIsADataError', async () => {
  const result = locateRepositories(sandbox.root);

  await expect(result).rejects.toThrow(`No git repositories found in ${sandbox.root}`);
});

test('reposAreResolvedRelativeToTheFolder', async () => {
  sandbox.acmeRepository('one');
  sandbox.acmeRepository('two');
  sandbox.acmeRepository('three');

  const result = await locateRepositories(sandbox.root, ['one', 'three']);

  expect(names(result)).toEqual(['one', 'three']);
});

test('reposOverrideTheRepositoryTheFolderIsIn', async () => {
  sandbox.acmeRepository('app');
  sandbox.acmeRepository('app/nested');

  const result = await locateRepositories(sandbox.path('app'), ['nested']);

  expect(names(result)).toEqual(['app-nested']);
});

test('missingReposPathIsADataErrorNamingIt', async () => {
  const result = locateRepositories(sandbox.root, ['nope']);

  await expect(result).rejects.toThrow(`${sandbox.path('nope')} is not inside a git repository`);
});

test('locatingRepositoriesPairsEachWithItsPathRelativeToTheFolder', async () => {
  sandbox.acmeRepository('one');
  sandbox.acmeRepository('group/two');

  const result = await locateRepositories(sandbox.root);

  expect(result.map((located) => located.path)).toEqual(['group/two', 'one']);
});

test('locatingInsideARepositoryReturnsTheCurrentFolderPath', async () => {
  sandbox.acmeRepository('app');

  const result = await locateRepositories(sandbox.path('app'));

  expect(result.map((located) => located.path)).toEqual(['.']);
});

test('aRepositoryWithAGitLabRemoteIsLocatedByItsRemoteName', async () => {
  sandbox.repository('lab').remote('origin', 'https://gitlab.com/acme/lab.git');

  const result = await locateRepositories(sandbox.root);

  expect(result).toEqual([{ path: 'lab', name: 'acme/lab', host: 'gitlab.com' }]);
});

test('aRepositoryWithoutARemoteIsLocatedByItsFolderName', async () => {
  sandbox.repository('plain');

  const result = await locateRepositories(sandbox.root);

  expect(result).toEqual([{ path: 'plain', name: 'plain' }]);
});

test('twoClonesOfTheSameRemoteAreLocatedOnce', async () => {
  sandbox.repository('a').remote('origin', 'git@gitlab.com:acme/app.git');
  sandbox.repository('b').remote('origin', 'https://gitlab.com/acme/app');

  const result = await locateRepositories(sandbox.root);

  expect(result.map((located) => located.path)).toEqual(['a']);
});
