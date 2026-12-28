import { expect, test } from 'vitest';
import { deletedAccount, createPullRequestMetricUseCases, type PullRequestActivity } from '#src/domain/index.ts';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';
import { portsOver, sourceOf, sprintOf } from '#test/domain/repository-ports.ts';

const web = { host: 'github.com', owner: 'acme', name: 'web' };

const merged: PullRequestActivity = {
  number: 1,
  author: deletedAccount,
  createdAt: '2026-05-01T00:00:00Z',
  state: 'merged',
  mergedAt: '2026-05-05T00:00:00Z',
  additions: 1,
  deletions: 0,
  draftEvents: [],
  comments: [],
  reviewComments: [],
  reviews: [],
};

function metrics() {
  return createPullRequestMetricUseCases(
    portsOver({
      pullRequests: sourceOf([web, [merged]]),
      repositories: checkoutsAt({ web }),
      sprint: sprintOf({ start: '2026-05-04', end: '2026-05-15' }),
    }),
  );
}

const may = { statistic: 'total', period: 'sprint', since: '2026-05-04', until: '2026-05-17' };

test('aPullRequestMetricIsGroupedByTheSetSprint', async () => {
  const result = await metrics().query({ family: 'pr', metric: 'prsMerged', ...may });

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([['2026-05-04', 1]]);
});

test('aPullRequestOfTheOnlyRepositoryIsExplained', async () => {
  const explanation = await metrics().explain({ number: 1, repos: ['web'] });

  expect(explanation.number).toBe(1);
});
