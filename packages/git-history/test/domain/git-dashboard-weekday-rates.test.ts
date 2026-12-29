import { expect, test } from 'vitest';
import {
  commit,
  EARLIER,
  historyOf,
  metricById,
  NOW,
  ports,
  queryGitDashboard,
  repository,
  WEEKDAYS,
} from '#test/domain/git-read.ts';

const TWO_WEEKS = { period: 'daily', since: '2026-03-02', until: '2026-03-15' };
const at = (date: string) => commit(`${date}T10:00:00Z`, 1, 0);

async function dashboardOf(dates: string[], request: Record<string, unknown> = {}) {
  const history = historyOf({ [repository.path]: [EARLIER, ...dates.map(at)] });
  return queryGitDashboard(ports({ history }), { ...TWO_WEEKS, ...request }, NOW);
}

test('commitsAndTheirDailyRateCarryTheDailyRatePerWeekday', async () => {
  const dashboard = await dashboardOf(['2026-03-02', '2026-03-02', '2026-03-09']);

  const monday = { weekday: 'mon', dayCount: 2, total: 3, dailyRate: 1.5 };
  const panels = [{ kind: 'weekday-rates', unit: 'commits/day', rates: { days: expect.arrayContaining([monday]) } }];
  expect(metricById(dashboard, 'commits').panels).toMatchObject(panels);
  expect(metricById(dashboard, 'commitsPerDay').panels).toMatchObject(panels);
});

test.each([
  { id: 'linesChanged', title: 'Lines changed', total: 2 },
  { id: 'linesAdded', title: 'Lines added', total: 2 },
  { id: 'linesDeleted', title: 'Lines deleted', total: 0 },
])('eachPartOfLinesChangedCarriesItsOwnLinesPerWeekday $id', async ({ id, title, total }) => {
  const dashboard = await dashboardOf(['2026-03-02', '2026-03-09']);

  const monday = { weekday: 'mon', dayCount: 2, total, dailyRate: total / 2 };
  const rates = { days: expect.arrayContaining([monday]) };
  const panels = [{ kind: 'weekday-rates', title, unit: 'lines/day', countUnit: 'lines', rates }];
  expect(metricById(dashboard, id).panels).toMatchObject(panels);
  expect(metricById(dashboard, `${id}PerDay`).panels).toMatchObject(panels);
});

test('noOtherMetricHasAPanel', async () => {
  const dashboard = await dashboardOf(['2026-03-02']);

  const withoutPanels = dashboard.metrics.filter(({ panels }) => !panels).map(({ id }) => id);
  expect(withoutPanels).toEqual(['revertRate', 'agentCommits', 'totalLines']);
});

async function ratesOverAWeekendWith(workSchedule: typeof WEEKDAYS) {
  const dashboard = await dashboardOf(['2026-03-06', '2026-03-07'], { workSchedule });
  return metricById(dashboard, 'commits').panels?.[0]?.rates;
}

test('onlyTheWorkingWeekdaysAreListed', async () => {
  const rates = await ratesOverAWeekendWith(WEEKDAYS);

  expect(rates?.days.map(({ weekday }) => weekday)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri']);
});

test('theCommitsOnNonWorkingDaysAreCountedApart', async () => {
  const rates = await ratesOverAWeekendWith(WEEKDAYS);

  expect(rates?.nonWorking).toBe(1);
});
