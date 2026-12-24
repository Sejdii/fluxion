import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { githubAccess, loggedInHosts } from '../../src/github/github-cli-executor.js';

const originalPath = process.env.PATH;

afterEach(() => {
  process.env.PATH = originalPath;
});

test('aMachineWithoutGhReportsItAsMissing', async () => {
  process.env.PATH = mkdtempSync(join(tmpdir(), 'no-gh-'));

  expect(await githubAccess()).toEqual({ state: 'missing' });
});

test('aHostWithALoginIsReady', async () => {
  const accounts = () => Promise.resolve({ 'github.com': [{ state: 'success', login: 'ann' }] });

  expect(await githubAccess(accounts)).toEqual({ state: 'ready', hosts: ['github.com'] });
});

test('noLoginOnAnyHostIsLoggedOut', async () => {
  expect(await githubAccess(() => Promise.resolve({}))).toEqual({ state: 'loggedOut' });
});

test('aClientWithoutGhReportsItAsMissing', async () => {
  expect(await githubAccess(() => Promise.resolve(null))).toEqual({ state: 'missing' });
});

test('listingTheHostsWithoutGhSaysHowToInstallIt', async () => {
  await expect(loggedInHosts(() => Promise.resolve(null))).rejects.toThrow('The gh CLI was not found');
});
