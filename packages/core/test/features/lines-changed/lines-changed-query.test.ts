import { expect, test } from 'vitest';
import { InMemoryGitHistorySource, queryLinesChanged, type CommitActivity } from '../../../src/index.js';

const NOW = new Date('2026-05-20T10:00:00Z');
const repository = { path: '/work/app', name: 'acme/app' };

function commit(committedAt: string, additions: number, deletions: number): CommitActivity {
  return { committedAt, additions, deletions };
}

const EARLIER_YEAR = commit('2025-01-01T10:00:00Z', 1, 1);

async function query(commits: CommitActivity[] = [EARLIER_YEAR], request: Record<string, unknown> = {}) {
  const history = new InMemoryGitHistorySource();
  history.set(repository.path, commits);
  const ports = { history, repositories: { find: () => Promise.resolve([repository]) } };
  return queryLinesChanged(
    ports,
    { statistic: 'total', period: 'overall', since: '2026-01-01', until: '2026-12-31', ...request },
    NOW,
  );
}

test('aMergeCommitWithZeroLinesStillCountsAsACommitButAddsNoLines', async () => {
  const result = await query([commit('2026-03-10T10:00:00Z', 0, 0), commit('2026-03-11T10:00:00Z', 3, 1)]);

  expect(result.rows[0]).toMatchObject({ n: 2, value: 4, added: 3, deleted: 1, changed: 4 });
});

test('anEmptyPeriodHasAZeroTotalNotAMissingValue', async () => {
  const result = await query(undefined, { period: 'monthly', since: '2026-03-01', until: '2026-03-31' });

  expect(result.rows).toEqual([{ period: '2026-03', n: 0, value: 0, added: 0, deleted: 0, changed: 0 }]);
});

test('weeksStartOnMonday', async () => {
  const result = await query([commit('2026-03-15T10:00:00Z', 1, 0), commit('2026-03-16T10:00:00Z', 2, 0)], {
    period: 'weekly',
    since: '2026-03-09',
    until: '2026-03-22',
  });

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([
    ['2026-03-09', 1],
    ['2026-03-16', 2],
  ]);
});

test('theResultCarriesTheLinesUnit', async () => {
  expect((await query()).unit).toBe('lines');
});

test('theCurrentPeriodIsMarkedInProgress', async () => {
  const result = await query(undefined, { period: 'monthly', since: '2026-05-01', until: '2026-05-20' });

  expect(result.rows[0]).toMatchObject({ period: '2026-05', inProgress: true });
});

test('aRepositoryTheHistoryKnowsNothingAboutHasNoCommits', async () => {
  const ports = {
    history: new InMemoryGitHistorySource(),
    repositories: { find: () => Promise.resolve([repository]) },
  };

  const result = await queryLinesChanged(ports, { statistic: 'total', period: 'overall' }, NOW);

  expect(result.rows[0]).toMatchObject({ n: 0, value: 0 });
});
