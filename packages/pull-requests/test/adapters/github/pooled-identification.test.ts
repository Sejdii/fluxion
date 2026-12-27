import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { findRepositories } from '../../../src/adapters/github/identify-repositories.js';

const HOSTS = () => Promise.resolve(['github.com']);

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

test('failingRepositoryInReposIsNamed', async () => {
  repository('good');
  repository('bad', '');

  const result = findRepositories(root, HOSTS, ['good', 'bad']);

  await expect(result).rejects.toThrow(`${join(root, 'bad')} has no GitHub remote`);
});

test('failingRepositoryFoundByScanIsNamed', async () => {
  repository('good');
  repository('bad', 'https://gitlab.com/acme/bad.git');

  const result = findRepositories(root, HOSTS);

  await expect(result).rejects.toThrow(`${join(root, 'bad')} has no GitHub remote`);
});

test('twoClonesOfTheSameRepositoryArePooledOnce', async () => {
  repository('a', 'git@github.com:acme/app.git');
  repository('b', 'https://github.com/acme/app');

  const result = await findRepositories(root, HOSTS);

  expect(result).toEqual([{ host: 'github.com', owner: 'acme', name: 'app' }]);
});
