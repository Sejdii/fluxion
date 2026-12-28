import { expect, test } from 'vitest';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { mergedOn, mergedPerPeriod, now, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';
import { panelOf } from '#test/domain/metric-panel.ts';
import { finding, portsOver } from '#test/domain/repository-ports.ts';

async function dashboardMetric(id: string, since: string) {
  const source = sourceWith([
    web,
    mergedOn('2025-09-20', '2025-10-01', '2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01'),
  ]);
  const ports = portsOver({ pullRequests: source, repositories: finding(web) });
  const query = { family: 'pr', period: 'monthly', since, until: '2026-03-31' };
  const result = await readPullRequests(ports, query, now);
  return result.metrics.find((metric) => metric.id === id);
}

const mergedMetric = (since: string) => dashboardMetric('prsMerged', since);

test('aPrsMergedTrendLeavesOutAPeriodCutOffByTheRange', async () => {
  const merged = await mergedMetric('2025-09-15');

  expect(merged?.rows[0]).toMatchObject({ period: '2025-09', partial: true });
  expect(merged?.trend).toMatchObject({ first: { periods: ['2025-10', '2025-11'] } });
});

test('theValueOfARangeThatCutsAPeriodIsNotPartial', async () => {
  const merged = await mergedMetric('2025-09-15');

  expect(merged?.singleValue.partial).toBeUndefined();
});

async function commentedShare() {
  const comments = await dashboardMetric('comments', '2025-09-15');
  return panelOf(comments, 'share')?.share;
}

test('aSharePanelRowCutOffByTheRangeIsPartial', async () => {
  const share = await commentedShare();

  expect(share?.rows.map((row) => row.partial ?? false)).toEqual([true, ...Array<boolean>(6).fill(false)]);
});

test('theShareOfARangeThatCutsAPeriodIsNotPartial', async () => {
  const share = await commentedShare();

  expect(share?.singleValue.partial).toBeUndefined();
});

test('aQueriedPeriodCutOffByTheRangeIsPartialWithoutAMigrationGap', async () => {
  const result = await mergedPerPeriod(sourceWith([web, mergedOn('2026-02-15')]), [], { since: '2026-02-10' });

  expect(result.rows[0]).toMatchObject({ period: '2026-02', partial: true });
  expect(result.rows[0]?.migrationGap).toBeUndefined();
});

test('aPeriodCutOffByTheRangeThatHasAMigrationGapSaysSo', async () => {
  const source = sourceWith([web, mergedOn('2026-03-15')]);
  const migration = { repository: web, from: '2026-03-10' };

  const result = await mergedPerPeriod(source, [migration], { since: '2026-03-05' });

  expect(result.rows[0]).toMatchObject({ period: '2026-03', partial: true, migrationGap: true });
});
