import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { LocalEntry, PullRequestActivity, RepositoryRef } from '#src/domain/index.ts';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { fileLocalCache } from '#src/adapters/index.ts';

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
    comments: [{ actor: 'deleted', at: '2026-04-02T00:00:00Z' }],
    reviewComments: [{ actor: { login: 'ci', isBot: true }, at: '2026-04-02T01:00:00Z' }],
    reviews: [{ actor: { login: 'bob', isBot: false }, at: '2026-04-02T02:00:00Z', hasBody: true }],
    commitAuthors: [{ email: 'noreply@anthropic.com' }],
  },
];

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'fluxion-home-'));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

async function savedCount(): Promise<number | string> {
  const read = await fileLocalCache(home).read(repository, april);
  return read.state === 'saved' ? read.pullRequests.length : read.state;
}

async function readingOf(text: string): Promise<LocalEntry> {
  await mkdir(dirname(join(home, file)), { recursive: true });
  await writeFile(join(home, file), text);
  return fileLocalCache(home).read(repository, april);
}

test('aWrittenMonthIsReadBackAsItWas', async () => {
  const localCache = fileLocalCache(home);

  await localCache.write(repository, april, pullRequests);

  expect(await localCache.read(repository, april)).toEqual({ state: 'saved', pullRequests });
});

test('aMonthIsWrittenToOneFileNamedAfterTheRepositoryAndItsDays', async () => {
  await fileLocalCache(home).write(repository, april, pullRequests);

  expect(await readdir(join(home, dirname(file)))).toEqual(['2026-04-01..2026-04-30.json']);
});

test('aMonthThatWasNeverWrittenIsMissing', async () => {
  expect(await fileLocalCache(home).read(repository, april)).toEqual({ state: 'missing' });
});

test('aFileThatIsNotJsonIsDamaged', async () => {
  expect(await readingOf('{"version": 1, "pullReq')).toEqual({ state: 'damaged' });
});

test('aFileThatIsNotAnObjectIsDamaged', async () => {
  expect(await readingOf('[1, 2]')).toEqual({ state: 'damaged' });
});

test('aFileWithInvalidRecordsIsDamaged', async () => {
  expect(await readingOf(JSON.stringify({ version: 2, pullRequests: [{ number: 'seven' }] }))).toEqual({
    state: 'damaged',
  });
});

test('aFileThatCannotBeReadIsDamaged', async () => {
  await mkdir(join(home, file), { recursive: true });

  expect(await fileLocalCache(home).read(repository, april)).toEqual({ state: 'damaged' });
});

test('aFileWithoutAFormatVersionIsDamaged', async () => {
  expect(await readingOf(JSON.stringify({ pullRequests }))).toEqual({ state: 'damaged' });
});

test('aFileInAnOlderFormatVersionIsOutdated', async () => {
  expect(await readingOf(JSON.stringify({ version: 0, pullRequests }))).toEqual({ state: 'outdated' });
});

test('concurrentWritesOfOneMonthLeaveOneWholeEntry', async () => {
  const many = Array.from({ length: 200 }, (_, index) => ({ ...pullRequests[0]!, number: index + 1 }));

  await Promise.all([
    fileLocalCache(home).write(repository, april, many),
    fileLocalCache(home).write(repository, april, pullRequests),
  ]);

  expect([await savedCount(), await readdir(join(home, dirname(file)))]).toEqual([
    expect.toBeOneOf([1, 200]),
    ['2026-04-01..2026-04-30.json'],
  ]);
});

test('aMonthSavedBeforeCommitAuthorsWereKeptIsOutdated', async () => {
  expect(await readingOf(JSON.stringify({ version: 1, pullRequests: [] }))).toEqual({ state: 'outdated' });
});

const storedPullRequest = {
  number: 7,
  author: null,
  createdAt: '2026-04-01T00:00:00Z',
  mergedAt: '2026-04-03T00:00:00Z',
  additions: 4,
  deletions: 2,
  draftEvents: [],
  comments: [{ actor: null, at: '2026-04-02T00:00:00Z' }],
  reviewComments: [{ actor: null, at: '2026-04-02T01:00:00Z' }],
  reviews: [{ actor: null, at: '2026-04-02T02:00:00Z', hasBody: true }],
  commitAuthors: [{ login: null, email: 'noreply@anthropic.com' }],
};
const loadedPullRequest: PullRequestActivity = {
  ...storedPullRequest,
  author: 'deleted',
  comments: [{ actor: 'deleted', at: '2026-04-02T00:00:00Z' }],
  reviewComments: [{ actor: 'deleted', at: '2026-04-02T01:00:00Z' }],
  reviews: [{ actor: 'deleted', at: '2026-04-02T02:00:00Z', hasBody: true }],
  commitAuthors: [{ email: 'noreply@anthropic.com' }],
};

test('aDeletedAccountAndAMissingCommitAuthorLoginAreReadFromTheCurrentFormat', async () => {
  const text = JSON.stringify({ version: 2, pullRequests: [storedPullRequest] });

  expect(await readingOf(text)).toEqual({ state: 'saved', pullRequests: [loadedPullRequest] });
});

test('aDeletedAccountAndAMissingCommitAuthorLoginAreWrittenInTheCurrentFormat', async () => {
  await fileLocalCache(home).write(repository, april, [loadedPullRequest]);

  const written = JSON.parse(await readFile(join(home, file), 'utf8')) as { pullRequests: unknown };

  expect(written.pullRequests).toEqual([storedPullRequest]);
});
