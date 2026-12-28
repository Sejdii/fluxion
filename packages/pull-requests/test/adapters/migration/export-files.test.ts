import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DataError } from '@fluxion/insight';
import type { PullRequestActivity, RepositoryExport } from '#src/domain/index.ts';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { exportStore } from '#src/adapters/index.ts';

const exported: RepositoryExport = {
  repository: { host: 'old.example.com', owner: 'team', name: 'web' },
  until: '2026-03-07',
  pullRequests: [
    {
      number: 7,
      author: { login: 'ann', isBot: false },
      createdAt: '2026-02-01T00:00:00Z',
      mergedAt: '2026-02-03T00:00:00Z',
      additions: 4,
      deletions: 2,
      draftEvents: [{ kind: 'ready_for_review', at: '2026-02-01T01:00:00Z' }],
      comments: [{ actor: 'deleted', at: '2026-02-02T00:00:00Z' }],
      reviewComments: [{ actor: { login: 'ci', isBot: true }, at: '2026-02-02T01:00:00Z' }],
      reviews: [{ actor: { login: 'bob', isBot: false }, at: '2026-02-02T02:00:00Z', hasBody: true }],
      commitAuthors: [{ login: 'claude', email: 'noreply@anthropic.com' }],
    },
  ],
};
const file = 'exports/old.example.com/team/web.json';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'fluxion-export-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function loadingOf(text: string): Promise<unknown> {
  await writeFile(join(directory, 'broken.json'), text);
  return exportStore(directory)
    .load('broken.json')
    .catch((error: unknown) => error);
}

test('aSavedExportIsLoadedBackAsItWas', async () => {
  const store = exportStore(directory);

  const saved = await store.save(exported);

  expect([saved, await store.load(saved)]).toEqual([file, exported]);
});

test('pathsAreRelativeToTheFolderOfTheMigrationFile', async () => {
  const store = exportStore(directory, 'config/moves.yaml');

  await store.save(exported);

  expect(await readdir(join(directory, 'config', dirname(file)))).toEqual(['web.json']);
});

test('theFileIsVersioned', async () => {
  await exportStore(directory).save(exported);

  const written = JSON.parse(await readFile(join(directory, file), 'utf8')) as object;

  expect(written).toMatchObject({ version: 2, repository: 'old.example.com/team/web', until: '2026-03-07' });
});

test('onlyTheActivityRecordsAreWritten', async () => {
  const withTitle = { ...exported, pullRequests: exported.pullRequests.map((one) => ({ ...one, title: 'secret' })) };

  await exportStore(directory).save(withTitle);

  expect(await readFile(join(directory, file), 'utf8')).not.toContain('secret');
});

test('aFailedSaveLeavesNoPartialFile', async () => {
  await mkdir(join(directory, file), { recursive: true });

  const result = exportStore(directory).save(exported);

  await expect(result).rejects.toThrow(DataError);
  expect(await readdir(join(directory, dirname(file)))).toEqual(['web.json']);
});

test('aMissingExportFails', async () => {
  const result = exportStore(directory).load('nope.json');

  await expect(result).rejects.toThrow(new DataError(`Export ${join(directory, 'nope.json')} was not found`));
});

const envelope = '"version":1,"repository":"a.com/b/c","until":"2026-01-01"';

test.each([
  ['is cut off', '{"version":1,', 'is broken'],
  ['is not an object', '[]', 'is broken'],
  ['has a newer version', '{"version":3}', 'has format version 3'],
  ['names no repository', '{"version":1,"until":"2026-01-01","pullRequests":[]}', 'is broken'],
  ['has no pull requests', `{${envelope}}`, 'is broken'],
  ['has an incomplete pull request', `{${envelope},"pullRequests":[{"number":1}]}`, 'is broken'],
  [
    'has an until that is no date',
    '{"version":1,"repository":"a.com/b/c","until":"zzz","pullRequests":[]}',
    'is broken',
  ],
  [
    'has a merge time that is no time',
    `{${envelope},"pullRequests":[{"number":1,"author":null,"createdAt":"2026-01-01T00:00:00Z","mergedAt":"garbage","additions":0,"deletions":0,"draftEvents":[],"comments":[],"reviewComments":[],"reviews":[]}]}`,
    'is broken',
  ],
  [
    'has an unknown draft event',
    `{${envelope},"pullRequests":[{"number":1,"author":null,"createdAt":"2026-01-01T00:00:00Z","mergedAt":"2026-01-02T00:00:00Z","additions":0,"deletions":0,"draftEvents":[{"kind":"other","at":"2026-01-01T00:00:00Z"}],"comments":[],"reviewComments":[],"reviews":[]}]}`,
    'is broken',
  ],
])('rejects an export that %s', async (_name, text, message) => {
  const error = await loadingOf(text);

  expect(error).toBeInstanceOf(DataError);
  expect((error as Error).message).toContain(message);
});

test('aVersionOneExportIsStillReadWithItsCommitAuthorsUnknown', async () => {
  const old = exported.pullRequests.map((pullRequest) => ({
    ...pullRequest,
    comments: [{ actor: null, at: '2026-02-02T00:00:00Z' }],
    commitAuthors: undefined,
  }));
  await writeFile(
    join(directory, 'old.json'),
    JSON.stringify({ version: 1, repository: 'old.example.com/team/web', until: '2026-03-07', pullRequests: old }),
  );

  const loaded = await exportStore(directory).load('old.json');

  expect(loaded.pullRequests.map((pullRequest) => 'commitAuthors' in pullRequest)).toEqual([false]);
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

test('aDeletedAccountAndAMissingCommitAuthorLoginAreLoadedFromTheCurrentFormat', async () => {
  const text = JSON.stringify({
    version: 2,
    repository: 'old.example.com/team/web',
    until: '2026-04-30',
    pullRequests: [storedPullRequest],
  });

  expect(await loadingOf(text)).toMatchObject({ pullRequests: [loadedPullRequest] });
});

test('aDeletedAccountAndAMissingCommitAuthorLoginAreSavedInTheCurrentFormat', async () => {
  const saved = await exportStore(directory).save({ ...exported, pullRequests: [loadedPullRequest] });

  const written = JSON.parse(await readFile(join(directory, saved), 'utf8')) as { pullRequests: unknown };

  expect(written.pullRequests).toEqual([storedPullRequest]);
});
