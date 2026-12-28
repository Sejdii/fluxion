import { expect, test } from 'vitest';
import { type CommitActivity } from '#src/domain/index.ts';
import { queryGitMetric } from '#src/domain/git-metric-query.ts';
import { commit, NOW, ports, repository, historyOf } from '#test/domain/git-read.ts';

const coAuthored: CommitActivity = {
  ...commit('2026-03-10T10:00:00Z', 1, 0),
  coAuthorEmails: ['noreply@anthropic.com'],
};

function query(commits: CommitActivity[], request: Record<string, unknown> = {}) {
  return queryGitMetric(
    ports({ history: historyOf({ [repository.path]: commits }) }),
    {
      metric: 'agentCommits',
      statistic: 'share',
      period: 'overall',
      since: '2026-01-01',
      until: '2026-12-31',
      ...request,
    },
    NOW,
  );
}

test('theAgentCommitShareIsQueriedWithTheCommitsBehindIt', async () => {
  const result = await query([coAuthored, commit('2026-03-11T10:00:00Z', 1, 0)]);

  expect(result).toMatchObject({ unit: 'share', rows: [{ n: 2, value: 50, detail: '1 of 2 commits' }] });
});

test('onlyAuthorLeavesOutCoAuthoredCommits', async () => {
  const result = await query([coAuthored], { options: { onlyAuthor: true } });

  expect(result.rows[0]).toMatchObject({ value: 0 });
});

test('onlyAuthorIsAUsageErrorForOtherGitMetrics', async () => {
  const asked = query([coAuthored], { metric: 'commits', statistic: 'total', options: { onlyAuthor: true } });

  await expect(asked).rejects.toThrow('Option "onlyAuthor" works only with agentCommits');
});
