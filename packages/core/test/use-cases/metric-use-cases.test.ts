import { expect, test } from 'vitest';
import {
  createGitHistoryMetricUseCases,
  createPullRequestMetricUseCases,
  InMemoryAgentListSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
} from '../../src/index.js';
import { checkoutsAt } from '../../../pull-requests/test/domain/in-memory-folder.js';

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
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [
    {
      committedAt: '2026-05-06T10:00:00Z',
      additions: 3,
      deletions: 0,
      isRevert: false,
      authorEmail: 'dev@acme.com',
      coAuthorEmails: [],
    },
  ]);
  const ports = {
    pullRequests,
    gitHistory,
    repositories: checkoutsAt({ web }),
    agentList: new InMemoryAgentListSetting(),
    sprint: new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
  return { pr: createPullRequestMetricUseCases(ports), git: createGitHistoryMetricUseCases(ports) };
}

const may = { statistic: 'total', period: 'sprint', since: '2026-05-04', until: '2026-05-17' };

test('aPullRequestMetricIsGroupedByTheSetSprint', async () => {
  const result = await metrics().pr.query({ family: 'pr', metric: 'prsMerged', ...may });

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([['2026-05-04', 1]]);
});

test('aGitMetricReadsTheCommitsOfTheLocatedRepository', async () => {
  const result = await metrics().git.query({ family: 'git', metric: 'linesChanged', ...may });

  expect(result.rows.map(({ value }) => value)).toEqual([3]);
});

test('aPullRequestOfTheOnlyRepositoryIsExplained', async () => {
  const explanation = await metrics().pr.explain({ number: 1, repos: ['web'] });

  expect(explanation.number).toBe(1);
});
