import { expect, test } from 'vitest';
import {
  createPullRequestMetricUseCases,
  InMemoryExportStore,
  InMemoryPullRequestSource,
} from '../../src/domain/index.js';
import { InMemoryAgentListSetting } from '../../../people/src/domain/index.js';
import { InMemorySprintSetting } from '../../../insight/src/domain/index.js';
import { checkoutsAt } from './in-memory-folder.js';

const web = { host: 'github.com', owner: 'acme', name: 'web' };

const merged = {
  number: 1,
  author: null,
  createdAt: '2026-05-01T00:00:00Z',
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
