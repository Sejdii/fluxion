import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import { expect, test } from 'vitest';
import { dashboardGroupResult } from '#test/module/dashboard-group-result.ts';
import { locatorOf } from '#test/fake-locator.ts';

const checkouts = ['web', 'api'].map((name) => ({
  path: name,
  repository: { host: 'github.com', owner: 'acme', name },
}));

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

test('theDashboardApiSplitsCommitsByRepository', async () => {
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [commit('2026-04-02T10:00:00Z'), commit('2026-04-03T10:00:00Z')]);
  gitHistory.set('/work/api', [commit('2026-04-04T10:00:00Z')]);

  const repositories = locatorOf('/work', () => checkouts);
  const query = 'period=monthly&since=2026-04-01&until=2026-04-30';

  const { metrics } = await dashboardGroupResult({ repositories, gitHistory }, 'git', query);

  expect(metrics.find(({ id }) => id === 'commits')).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ values: { total: 3 }, parts: [1, 2] }],
    singleValue: { values: { total: 3 }, parts: [1, 2] },
  });
});
