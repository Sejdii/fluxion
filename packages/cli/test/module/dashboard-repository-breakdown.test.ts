import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import type { GroupResult } from '@fluxion/insight';
import { afterEach, expect, test } from 'vitest';
import { composeDashboard, startDashboard } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';

const checkouts = ['web', 'api'].map((name) => ({
  path: name,
  repository: { host: 'github.com', owner: 'acme', name },
}));
const closers: (() => Promise<void>)[] = [];

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()));
});

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

async function gitDashboardOver(gitHistory: InMemoryGitHistorySource): Promise<GroupResult> {
  const repositories = locatorOf('/work', () => checkouts);
  const dependencies = await composeDashboard(adaptersOver({ repositories, gitHistory }), {});
  const { url, close } = await startDashboard(dependencies);
  closers.push(close);
  const response = await fetch(`${url}/api/git/jobs?period=monthly&since=2026-04-01&until=2026-04-30`, {
    method: 'POST',
  });
  return (await response.json()) as GroupResult;
}

test('theDashboardApiSplitsCommitsByRepository', async () => {
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [commit('2026-04-02T10:00:00Z'), commit('2026-04-03T10:00:00Z')]);
  gitHistory.set('/work/api', [commit('2026-04-04T10:00:00Z')]);

  const { metrics } = await gitDashboardOver(gitHistory);

  expect(metrics.find(({ id }) => id === 'commits')).toMatchObject({
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [{ values: { total: 3 }, parts: [1, 2] }],
    singleValue: { values: { total: 3 }, parts: [1, 2] },
  });
});
