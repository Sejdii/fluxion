import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemoryGitHistorySource } from '#src/domain/index.ts';
import { queryGitMetric, type GitMetricRequest } from '#src/domain/git-metric-query.ts';
import { commit, NOW, other, ports, repository, WEEKDAYS } from '#test/domain/git-read.ts';

const march: GitMetricRequest = {
  metric: 'linesChanged',
  statistic: 'total',
  period: 'overall',
  since: '2026-03-01',
  until: '2026-03-31',
};

test('theMetricQueryPoolsTheCommitsOfEveryRepository', async () => {
  const pooled = ports(
    {
      [repository.path]: [commit('2026-03-10T10:00:00Z', 10, 2)],
      [other.path]: [commit('2026-03-11T10:00:00Z', 1, 1)],
    },
    [repository, other],
  );

  const result = await queryGitMetric(pooled, march, NOW);

  expect(result.rows).toEqual([{ period: 'overall', n: 2, value: 14, added: 11, deleted: 3, changed: 14 }]);
});

test('commitsOutsideTheRangeAreLeftOut', async () => {
  const history = ports({
    [repository.path]: [commit('2026-02-28T23:00:00Z', 100, 0), commit('2026-03-01T00:00:00Z', 1, 0)],
  });

  const result = await queryGitMetric(history, march, NOW);

  expect(result.rows[0]).toMatchObject({ n: 1, value: 1 });
});

test('aCommitBelongsToTheDayOfItsCommitterDateInTheWorkScheduleTimeZone', async () => {
  const history = ports({ [repository.path]: [commit('2026-03-10T23:30:00Z', 4, 0)] });

  const result = await queryGitMetric(
    history,
    {
      ...march,
      period: 'daily',
      since: '2026-03-10',
      until: '2026-03-11',
      workSchedule: { ...WEEKDAYS, timeZone: 'Europe/Warsaw' },
    },
    NOW,
  );

  expect(result.rows.map(({ period, value }) => [period, value])).toEqual([
    ['2026-03-10', 0],
    ['2026-03-11', 4],
  ]);
});

test('anUnknownPartIsAUsageError', async () => {
  const query = queryGitMetric(ports({}), { ...march, options: { part: 'everything' as 'added' } }, NOW);

  await expect(query).rejects.toThrow('Unknown part "everything". Allowed: changed, added, deleted');
});

test('partIsAUsageErrorForCommits', async () => {
  const query = queryGitMetric(ports({}), { ...march, metric: 'commits', options: { part: 'added' } }, NOW);

  await expect(query).rejects.toThrow('Option "part" works only with linesChanged');
});

test('anUnknownMetricIsAUsageErrorNamingTheAvailableOnes', async () => {
  const query = queryGitMetric(ports({}), { ...march, metric: 'commit' }, NOW);

  await expect(query).rejects.toThrow(
    'Unknown metric "commit" for family "git". Available: linesChanged, commits, revertRate',
  );
});

test('aRepositoryWithoutCommitsFailsTheQueryNamingIt', async () => {
  const query = queryGitMetric(ports({ [repository.path]: [] }), march, NOW);

  await expect(query).rejects.toThrow('acme/app has no commits');
});

test('aRepositoryWithoutADefaultBranchFailsTheQueryNamingIt', async () => {
  const history = new InMemoryGitHistorySource();
  history.failWith(repository.path, 'noDefaultBranch');

  const query = queryGitMetric(
    {
      history,
      repositories: { find: () => Promise.resolve([repository]) },
      publicHolidays: new InMemoryPublicHolidays(),
    },
    march,
    NOW,
  );

  await expect(query).rejects.toThrow('acme/app has no default branch');
});

test('aShallowNoteNamesTheOldestCommitPresent', async () => {
  const history = ports({
    [repository.path]: [
      commit('2026-03-20T10:00:00Z', 5, 5),
      commit('2026-03-10T10:00:00Z', 10, 2),
      commit('2026-03-15T10:00:00Z', 1, 1),
    ],
  });
  history.history.markShallow(repository.path);

  const result = await queryGitMetric(history, march, NOW);

  expect(result.shallowNotes).toEqual([
    expect.objectContaining({ repository: 'acme/app', oldestCommit: '2026-03-10' }),
  ]);
});
