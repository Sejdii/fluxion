import { expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import { InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { InMemoryGitHistorySource, type GitDashboard } from '@fluxion/git-history';
import { composeDashboard } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';

const repository = { host: 'github.com', owner: 'acme', name: 'web' };
const monthly = { period: 'monthly', since: '2026-04-01', until: '2026-04-30' };

async function dashboardOver() {
  const pullRequests = new InMemoryPullRequestSource();
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [
    {
      committedAt: '2026-04-06T10:00:00Z',
      additions: 3,
      deletions: 0,
      isRevert: false,
      authorEmail: 'dev@acme.com',
      coAuthorEmails: [],
    },
  ]);
  const repositories = locatorOf('/work', () => [{ path: 'web', repository }]);
  const { dashboard } = await composeDashboard(adaptersOver({ pullRequests, gitHistory, repositories }), {});
  return { dashboard, pullRequests };
}

test('gitHistoryIsListedNextToPullRequests', async () => {
  const { dashboard } = await dashboardOver();

  const groups = await dashboard.groups({ refresh: false });

  expect(groups.map(({ id, label }) => ({ id, label }))).toEqual([
    { id: 'pr', label: 'Pull requests' },
    { id: 'git', label: 'Git history' },
  ]);
});

test('theGitGroupReadsTheCommitsOfTheRepositories', async () => {
  const { dashboard } = await dashboardOver();

  const read = (await dashboard.read('git', monthly)) as GitDashboard;

  expect([read.n, read.repositories]).toEqual([1, ['acme/web']]);
});

test('readingTheGitGroupAsksNothingOfThePullRequestSource', async () => {
  const { dashboard, pullRequests } = await dashboardOver();
  pullRequests.failWith(new DataError('pull requests were read'));

  const read = (await dashboard.read('git', monthly)) as GitDashboard;

  expect(read.repositories).toEqual(['acme/web']);
});
