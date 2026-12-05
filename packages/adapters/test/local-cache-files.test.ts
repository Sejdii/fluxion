import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { PullRequestActivity, RepositoryRef } from '@fluxion/core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileLocalCache, fluxionHome } from '../src/index.js';

const repository: RepositoryRef = { host: 'GHE.example.com', owner: 'Team', name: 'web' };
const april = { since: '2026-04-01', until: '2026-04-30' };
const file = join('cache', 'ghe.example.com', 'team', 'web', '2026-04-01..2026-04-30.json');
const pullRequests: PullRequestActivity[] = [
  {
    number: 7,
    author: { login: 'ann', isBot: false },
    createdAt: '2026-04-01T00:00:00Z',
    mergedAt: '2026-04-03T00:00:00Z',
    additions: 4,
    deletions: 2,
    draftEvents: [{ kind: 'ready_for_review', at: '2026-04-01T01:00:00Z' }],
    comments: [{ actor: null, at: '2026-04-02T00:00:00Z' }],
    reviewComments: [{ actor: { login: 'ci', isBot: true }, at: '2026-04-02T01:00:00Z' }],
    reviews: [{ actor: { login: 'bob', isBot: false }, at: '2026-04-02T02:00:00Z', hasBody: true }],
  },
];

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

async function readingOf(text: string): Promise<PullRequestActivity[] | undefined> {
  await mkdir(dirname(join(home, file)), { recursive: true });
  await writeFile(join(home, file), text);
  return fileLocalCache(home).read(repository, april);
}

test('aWrittenMonthIsReadBackAsItWas', async () => {
  const localCache = fileLocalCache(home);

  await localCache.write(repository, april, pullRequests);

  expect(await localCache.read(repository, april)).toEqual(pullRequests);
});

test('aMonthIsWrittenToOneFileNamedAfterTheRepositoryAndItsDays', async () => {
  await fileLocalCache(home).write(repository, april, pullRequests);

  expect(await readdir(join(home, dirname(file)))).toEqual(['2026-04-01..2026-04-30.json']);
});

test('aMonthThatWasNeverWrittenIsMissing', async () => {
  expect(await fileLocalCache(home).read(repository, april)).toBeUndefined();
});

test('aFileThatIsNotJsonIsTreatedAsMissing', async () => {
  expect(await readingOf('{"version": 1, "pullReq')).toBeUndefined();
});

test('aFileInAnotherFormatVersionIsTreatedAsMissing', async () => {
  expect(await readingOf(JSON.stringify({ version: 0, pullRequests }))).toBeUndefined();
});

test('aFileWithInvalidRecordsIsTreatedAsMissing', async () => {
  expect(await readingOf(JSON.stringify({ version: 1, pullRequests: [{ number: 'seven' }] }))).toBeUndefined();
});

test('theLocalCacheIsKeptInFluxionHomeWhenItIsSet', () => {
  expect(fluxionHome({ FLUXION_HOME: home }, '/home/ann')).toBe(home);
});

test('theLocalCacheIsKeptInDotFluxionInTheHomeFolderByDefault', () => {
  expect(fluxionHome({}, '/home/ann')).toBe(join('/home/ann', '.fluxion'));
});

test('concurrentWritesOfOneMonthLeaveOneWholeEntry', async () => {
  const many = Array.from({ length: 200 }, (_, index) => ({ ...pullRequests[0]!, number: index + 1 }));

  await Promise.all([
    fileLocalCache(home).write(repository, april, many),
    fileLocalCache(home).write(repository, april, pullRequests),
  ]);

  expect([
    await fileLocalCache(home)
      .read(repository, april)
      .then((read) => read?.length),
    await readdir(join(home, dirname(file))),
  ]).toEqual([expect.toBeOneOf([1, 200]), ['2026-04-01..2026-04-30.json']]);
});
