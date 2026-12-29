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

test('noOtherMetricHasAPanel', async () => {
  const dashboard = await dashboardOf(['2026-03-02']);

  expect(dashboard.metrics.filter(({ panels }) => panels).map(({ id }) => id)).toEqual(['commits', 'commitsPerDay']);
});

test('theCommitsOnNonWorkingDaysAreCountedApart', async () => {
  const dashboard = await dashboardOf(['2026-03-06', '2026-03-07'], { workSchedule: WEEKDAYS });

  const [panel] = metricById(dashboard, 'commits').panels ?? [];

  expect(panel?.rates.days.map(({ weekday }) => weekday)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri']);
  expect(panel?.rates.nonWorking).toBe(1);
});
