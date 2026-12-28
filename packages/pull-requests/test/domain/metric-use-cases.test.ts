import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import {
  deletedAccount,
  createPullRequestMetricUseCases,
  InMemoryExportStore,
  InMemoryPullRequestSource,
  type PullRequestActivity,
} from '#src/domain/index.ts';
import { InMemoryAgentListSetting } from '@fluxion/people';
import { InMemorySprintSetting } from '@fluxion/insight';
import { checkoutsAt } from '#test/domain/in-memory-folder.ts';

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
  const pullRequests = new InMemoryPullRequestSource();
  pullRequests.set(web, [merged]);
  const ports = {
    pullRequests,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: checkoutsAt({ web }),
    agentList: new InMemoryAgentListSetting(),
    sprint: new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
  return createPullRequestMetricUseCases(ports);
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
