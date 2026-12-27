import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { findRepositories } from '../../../src/adapters/github/identify-repositories.js';

const HOSTS = () => Promise.resolve(['github.com']);

let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

test('failingRepositoryInReposIsNamed', async () => {
  sandbox.acmeRepository('good');
  sandbox.repository('bad');

  const result = findRepositories(sandbox.root, HOSTS, ['good', 'bad']);

  await expect(result).rejects.toThrow(`${sandbox.path('bad')} has no GitHub remote`);
});

test('failingRepositoryFoundByScanIsNamed', async () => {
  sandbox.acmeRepository('good');
  sandbox.repository('bad').remote('origin', 'https://gitlab.com/acme/bad.git');

  const result = findRepositories(sandbox.root, HOSTS);

  await expect(result).rejects.toThrow(`${sandbox.path('bad')} has no GitHub remote`);
});

test('twoClonesOfTheSameRepositoryArePooledOnce', async () => {
  sandbox.repository('a').remote('origin', 'git@github.com:acme/app.git');
  sandbox.repository('b').remote('origin', 'https://github.com/acme/app');

  const result = await findRepositories(sandbox.root, HOSTS);

  expect(result).toEqual([{ host: 'github.com', owner: 'acme', name: 'app' }]);
});
