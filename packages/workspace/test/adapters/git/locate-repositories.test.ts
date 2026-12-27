import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { locateRepositories } from '../../../src/adapters/index.js';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'fluxion-find-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function repository(path: string, remote = `git@github.com:acme/${path.replaceAll('/', '-')}.git`): void {
  const directory = join(root, path);
  mkdirSync(directory, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: directory });
  if (remote) execFileSync('git', ['remote', 'add', 'origin', remote], { cwd: directory });
}

function names(refs: { name: string }[]): string[] {
  return refs.map((ref) => ref.name.replace('acme/', '')).sort();
}

test('insideARepositoryUsesThatRepositoryFromASubfolder', async () => {
  repository('app');
  mkdirSync(join(root, 'app', 'src'));

  const result = await locateRepositories(join(root, 'app', 'src'));

  expect(names(result)).toEqual(['app']);
});

test('inAFolderScansDownwardForRepositories', async () => {
  repository('one');
  repository('group/two');

  const result = await locateRepositories(root);

  expect(names(result)).toEqual(['group-two', 'one']);
});

test('scanStopsAtTheFirstGitFolder', async () => {
  repository('outer');
  repository('outer/inner');

  const result = await locateRepositories(root);

  expect(names(result)).toEqual(['outer']);
});

test('scanSkipsHiddenFoldersAndNodeModules', async () => {
  repository('visible');
  repository('.hidden/repo');
  repository('node_modules/pkg');

  const result = await locateRepositories(root);

  expect(names(result)).toEqual(['visible']);
});

test('folderWithoutRepositoriesIsADataError', async () => {
  const result = locateRepositories(root);

  await expect(result).rejects.toThrow(`No git repositories found in ${root}`);
});

test('reposAreResolvedRelativeToTheFolder', async () => {
  repository('one');
  repository('two');
  repository('three');

  const result = await locateRepositories(root, ['one', 'three']);

  expect(names(result)).toEqual(['one', 'three']);
});

test('reposOverrideTheRepositoryTheFolderIsIn', async () => {
  repository('app');
  repository('app/nested');

  const result = await locateRepositories(join(root, 'app'), ['nested']);

  expect(names(result)).toEqual(['app-nested']);
});

test('missingReposPathIsADataErrorNamingIt', async () => {
  const result = locateRepositories(root, ['nope']);

  await expect(result).rejects.toThrow(`${join(root, 'nope')} is not inside a git repository`);
});

test('locatingRepositoriesPairsEachWithItsPathRelativeToTheFolder', async () => {
  repository('one');
  repository('group/two');

  const result = await locateRepositories(root);

  expect(result.map((located) => located.path)).toEqual(['group/two', 'one']);
});

test('locatingInsideARepositoryReturnsTheCurrentFolderPath', async () => {
  repository('app');

  const result = await locateRepositories(join(root, 'app'));

  expect(result.map((located) => located.path)).toEqual(['.']);
});

test('aRepositoryWithAGitLabRemoteIsLocatedByItsRemoteName', async () => {
  repository('lab', 'https://gitlab.com/acme/lab.git');

  const result = await locateRepositories(root);

  expect(result).toEqual([{ path: 'lab', name: 'acme/lab', host: 'gitlab.com' }]);
});

test('aRepositoryWithoutARemoteIsLocatedByItsFolderName', async () => {
  repository('plain', '');

  const result = await locateRepositories(root);

  expect(result).toEqual([{ path: 'plain', name: 'plain' }]);
});

test('twoClonesOfTheSameRemoteAreLocatedOnce', async () => {
  repository('a', 'git@gitlab.com:acme/app.git');
  repository('b', 'https://gitlab.com/acme/app');

  const result = await locateRepositories(root);

  expect(result.map((located) => located.path)).toEqual(['a']);
});
