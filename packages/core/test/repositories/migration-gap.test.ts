import { expect, test } from 'vitest';
import { InMemoryRepositoryFinder, queryDashboard, queryMetric, type Migration } from '../../src/index.js';
import { api, hostWide, mergedOn, mergedPerPeriod, now, oldWeb, sourceWith, web } from './migration-fixtures.js';

const onlyFrom: Migration = { repository: web, from: '2026-03-10' };
const marchGap: Migration = { host: 'new.ghe.com', from: '2026-04-01', former: [{ host: 'old.example.com', until: '2026-02-28' }] };

function history() {
  return sourceWith([oldWeb, mergedOn('2026-02-10')], [web, mergedOn('2026-04-01')]);
}

function dashboard(migrations: Migration[], since: string, until: string, source = history()) {
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(web), migrations };
  return queryDashboard(ports, { family: 'pr', period: 'monthly', since, until }, now);
}

async function metricOf(result: ReturnType<typeof dashboard>, id: string) {
  return (await result).metrics.find((metric) => metric.id === id);
}

test('aPeriodWithSomeGapDaysIsPartial', async () => {
  const result = await mergedPerPeriod(history(), [hostWide]);

  expect(result.rows.map((row) => row.partial ?? false)).toEqual([false, true, false]);
});

test('aPeriodWithNoCountedDaysHasNoValueAndIsNotALowSample', async () => {
  const result = await mergedPerPeriod(history(), [marchGap], { metric: 'prSize', statistic: 'median' });

  expect(result.rows[1]).toEqual({ period: '2026-03', n: 0, value: null, partial: true, noCountedDays: true });
});

test('aPartialPeriodKeepsItsValueAndItsLowSampleFlag', async () => {
  const source = sourceWith([oldWeb, []], [web, mergedOn('2026-03-15')]);

  const result = await mergedPerPeriod(source, [hostWide], { metric: 'prSize', statistic: 'median' });

  expect(result.rows[1]).toEqual({ period: '2026-03', n: 1, value: 1, partial: true, lowSample: true });
});

test('onlyTheDaysOfAPeriodInsideTheRangeDecideWhetherItIsPartial', async () => {
  const result = await mergedPerPeriod(history(), [hostWide], { since: '2026-03-10' });

  expect(result.rows[0]?.partial).toBeUndefined();
});

test('aPeriodKeepsItsValueWhenOnePooledRepositoryHasCountedDays', async () => {
  const source = sourceWith([web, []], [api, mergedOn('2026-03-05')]);
  const own: Migration = { repository: web, from: '2026-04-01' };

  const result = await mergedPerPeriod(source, [own], {}, [web, api]);

  expect(result.rows[1]).toEqual({ period: '2026-03', n: 1, value: 1, partial: true });
});

test('aFromOnlyEntryLeavesOutEverythingBeforeItEvenWithoutAFormerRepository', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10', '2026-03-09', '2026-03-10')]);

  const result = await mergedPerPeriod(source, [onlyFrom]);

  expect(result.rows.map((row) => row.value)).toEqual([null, 1, 0]);
  expect(result.migration).toEqual({ repositories: ['team/web'], treatedAsNew: [], notFound: [] });
});

test('theSingleValueOverARangeIsMarkedPartial', async () => {
  const merged = await metricOf(dashboard([marchGap], '2026-02-01', '2026-04-30'), 'prsMerged');

  expect(merged?.tiles.current).toEqual({ n: 2, values: { total: 2 }, partial: true });
});

test('theSingleValueOverARangeInsideAGapHasNoValue', async () => {
  const comments = await metricOf(dashboard([marchGap], '2026-03-01', '2026-03-31'), 'comments');

  expect(comments?.tiles.current).toEqual({ n: 0, values: { median: null, p90: null, total: null }, partial: true, noCountedDays: true });
});

test('dashboardPeriodsInAGapHaveNoValue', async () => {
  const merged = await metricOf(dashboard([marchGap], '2026-02-01', '2026-04-30'), 'prsMerged');

  expect(merged?.rows[1]).toEqual({ period: '2026-03', n: 0, values: { total: null }, partial: true, noCountedDays: true });
});

test('theChangeOfTotalsIsSkippedWhenTheSelectedRangeHasGapDays', async () => {
  const merged = await metricOf(dashboard([hostWide], '2026-03-01', '2026-04-30'), 'prsMerged');

  expect(merged?.tiles.changes['total']).toEqual({ skipped: 'gapDaysInTotals' });
});

test('theChangeOfTotalsIsSkippedWhenThePreviousRangeHasGapDays', async () => {
  const merged = await metricOf(dashboard([hostWide], '2026-04-01', '2026-04-30'), 'prsMerged');

  expect(merged?.tiles.changes['total']).toEqual({ skipped: 'gapDaysInTotals' });
});

test('theChangeOfTotalsStaysWhenNeitherRangeHasGapDays', async () => {
  const source = sourceWith([web, mergedOn('2026-05-01', '2026-05-20')]);

  const merged = await metricOf(dashboard([hostWide], '2026-05-15', '2026-05-31', source), 'prsMerged');

  expect(merged?.tiles.changes['total']).toEqual({ percent: 0, current: 1, previous: 1 });
});

test('onlyTheTotalsLoseTheirChangeWhenARangeHasSomeGapDays', async () => {
  const fivePerRange = [...Array<string>(5).fill('2026-03-15'), ...Array<string>(5).fill('2026-04-01')];
  const source = sourceWith([oldWeb, []], [web, mergedOn(...fivePerRange)]);

  const size = await metricOf(dashboard([hostWide], '2026-04-01', '2026-04-30', source), 'prSize');

  expect(size?.tiles.changes).toEqual({ median: { percent: 0, current: 1, previous: 1 }, p90: { percent: 0, current: 1, previous: 1 }, n: { skipped: 'gapDaysInTotals' } });
});

test('theDashboardSaysThatAMigrationWasApplied', async () => {
  const result = await dashboard([hostWide], '2026-02-01', '2026-04-30');

  expect(result.migration).toEqual({ repositories: ['team/web'], treatedAsNew: [], notFound: [] });
});

test('aMigratedDashboardNamesOnlyTheSelectedRepositories', async () => {
  const result = await dashboard([hostWide], '2026-02-01', '2026-04-30');

  expect(result.repositories).toEqual(['team/web']);
});

test('anOverallValueOverAGapIsPartial', async () => {
  const ports = { pullRequests: history(), repositories: new InMemoryRepositoryFinder(web), migrations: [hostWide] };

  const result = await queryMetric(ports, { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'overall', since: '2026-02-01', until: '2026-04-30' }, now);

  expect(result.rows).toEqual([{ period: 'overall', n: 2, value: 2, partial: true }]);
});

test('datesThatFollowOnEachOtherLeaveNoGap', async () => {
  const seamless: Migration = { host: 'new.ghe.com', from: '2026-03-10', former: [{ host: 'old.example.com', until: '2026-03-09' }] };

  const result = await mergedPerPeriod(history(), [seamless]);

  expect(result.rows.filter((row) => row.partial)).toEqual([]);
});

test('aHostWideFromOnlyEntryAppliesToEveryRepositoryItCovers', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10', '2026-04-01')]);

  const result = await mergedPerPeriod(source, [{ host: 'new.ghe.com', from: '2026-04-01' }]);

  expect(result.rows.map((row) => row.value)).toEqual([null, null, 1]);
});

test('theChangeIsSkippedWhenThePreviousRangeFallsEntirelyInAGap', async () => {
  const comments = await metricOf(dashboard([marchGap], '2026-04-01', '2026-04-30'), 'comments');

  expect(comments?.tiles.changes['median']).toEqual({ skipped: 'previousRangeInGap' });
});

test('theChangeIsSkippedWhenTheSelectedRangeFallsEntirelyInAGap', async () => {
  const comments = await metricOf(dashboard([marchGap], '2026-03-01', '2026-03-31'), 'comments');

  expect(comments?.tiles.changes['median']).toEqual({ skipped: 'selectedRangeInGap' });
});
