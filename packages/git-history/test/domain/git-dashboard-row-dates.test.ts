import { expect, test } from 'vitest';
import { metricById, NOW, ports, queryGitDashboard, WEEKDAYS } from '#test/domain/git-read.ts';

const request = { period: 'daily', since: '2026-03-07', until: '2026-03-10', workSchedule: WEEKDAYS };

test.each(['linesChanged', 'linesChangedPerDay', 'commits'])('everyRowOf_%s_CarriesTheDaysItCovers', async (id) => {
  const dashboard = await queryGitDashboard(ports({}), request, NOW);

  expect(metricById(dashboard, id).rows.map((row) => [row.since, row.until])).toEqual([
    ['2026-03-07', '2026-03-09'],
    ['2026-03-10', '2026-03-10'],
  ]);
});
