import { expect, test } from 'vitest';
import {
  commit,
  EARLIER,
  NOW,
  ports,
  queryGitDashboard,
  repository,
  WEEKDAYS,
  historyOf,
} from '#test/domain/git-read.ts';

const request = { period: 'monthly', since: '2026-01-01', until: '2026-04-30' };

test('theResultHasElevenMetricsTotalsFirstThenDailyRatesSharesAndSizes', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-02-10T10:00:00Z', 5, 2)] }) }),
    request,
    NOW,
  );

  expect(dashboard.metrics.map(({ id, unit }) => [id, unit])).toEqual([
    ['linesChanged', 'lines'],
    ['linesAdded', 'lines'],
    ['linesDeleted', 'lines'],
    ['commits', 'commits'],
    ['linesChangedPerDay', 'lines/day'],
    ['linesAddedPerDay', 'lines/day'],
    ['linesDeletedPerDay', 'lines/day'],
    ['commitsPerDay', 'commits/day'],
    ['revertRate', 'share'],
    ['agentCommits', 'share'],
    ['totalLines', 'lines'],
  ]);
});

test('anEmptyRangeCarriesItsOwnMessage', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    request,
    NOW,
  );

  expect(dashboard.n).toBe(0);
  expect(dashboard.emptyMessage).toBe('No commits in this range');
});

test('aShallowCloneBecomesAWarningNotice', async () => {
  const history = historyOf();
  history.set(repository.path, [commit('2026-02-10T10:00:00Z', 1, 1)]);
  history.markShallow(repository.path);
  const dashboard = await queryGitDashboard(
    { history, repositories: { find: () => Promise.resolve([repository]) } },
    request,
    NOW,
  );

  expect(dashboard.panels).toEqual([
    expect.objectContaining({
      kind: 'notice',
      tone: 'warning',
      text: expect.stringContaining('acme/app is a shallow clone'),
    }),
  ]);
});

test('aRangeWithoutWorkingDaysGetsOneNoticeAboutTheMissingDailyRate', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    { period: 'overall', since: '2026-03-07', until: '2026-03-08', workSchedule: WEEKDAYS },
    NOW,
  );

  expect(dashboard.panels).toEqual([
    { kind: 'notice', tone: 'info', text: 'No working days in this range, so there is no daily rate' },
  ]);
});

test('aPeriodWithoutWorkingDaysGetsANoticeAboutTheGap', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [commit('2026-01-03T10:00:00Z', 4, 0)] }) }),
    { period: 'weekly', since: '2026-01-03', until: '2026-02-28', workSchedule: WEEKDAYS },
    NOW,
  );

  expect(dashboard.panels).toEqual([
    { kind: 'notice', tone: 'info', text: 'Periods shown as a gap have no working days, so they have no daily rate' },
  ]);
});

test('withoutAShallowCloneOrAGapThereAreNoPanels', async () => {
  const dashboard = await queryGitDashboard(
    ports({ history: historyOf({ [repository.path]: [EARLIER] }) }),
    request,
    NOW,
  );

  expect(dashboard.panels).toEqual([]);
});
