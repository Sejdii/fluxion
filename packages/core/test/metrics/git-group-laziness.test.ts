import { expect, test } from 'vitest';
import {
  groupAvailability,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  groupOf,
  DataError,
  type RepositoryRef,
} from '../../src/index.js';

const app: RepositoryRef = { host: 'gitlab.com', owner: 'acme', name: 'app' };
const option = { path: '/work/app', name: 'acme/app', host: 'gitlab.com' };

test('listingTheGroupsReadsNoCommits', async () => {
  const history = new InMemoryGitHistorySource();
  history.defaultBranchCommits = () => Promise.reject(new Error('commits were read'));

  const groups = await groupAvailability([option], () => Promise.resolve({ state: 'missing' }), history);

  expect(groups).toContainEqual(expect.objectContaining({ id: 'git', available: true }));
});

test('readingTheGitGroupAsksNothingOfThePullRequestSource', async () => {
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.failWith(new DataError('pull requests were read'));

  const result = await groupOf('git')?.read(
    { period: 'monthly', since: '2026-03-01', until: '2026-03-31' },
    {
      pullRequests,
      repositories: { find: () => Promise.resolve([app]) },
      migrations: [],
      exports: new InMemoryExportStore(),
      localCache: new InMemoryLocalCache(),
      gitHistory: new InMemoryGitHistorySource(),
      gitRepositories: { find: () => Promise.resolve([option]) },
      now: () => new Date('2026-05-20T10:00:00Z'),
    },
  );

  expect(result).toMatchObject({ repositories: ['acme/app'] });
});
