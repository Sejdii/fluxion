import { expect, test } from 'vitest';
import { InMemoryGitHistorySource, InMemoryPullRequestSource, DataError } from '../../src/index.js';
import { groupAvailability } from '../../src/metric-groups.js';
import { queryGitDashboard } from '../features/lines-changed/git-read.js';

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

  const history = { history: new InMemoryGitHistorySource(), repositories: { find: () => Promise.resolve([option]) } };
  const request = { period: 'monthly', since: '2026-03-01', until: '2026-03-31' };

  const result = await queryGitDashboard(history, request, new Date('2026-05-20T10:00:00Z'), pullRequests);

  expect(result).toMatchObject({ repositories: ['acme/app'] });
});
