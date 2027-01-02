import { panelOf } from '#test/domain/metric-panel.ts';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import { type Migration } from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import {
  api,
  hostWide,
  mergedOn,
  mergedPerPeriod,
  now,
  oldWeb,
  sourceWith,
  web,
} from '#test/domain/repositories/merged-per-period.ts';
import { finding, portsOver } from '#test/domain/repository-ports.ts';

const onlyFrom: Migration = { repository: web, from: '2026-03-10' };
const marchGap: Migration = {
  host: 'new.ghe.com',
  from: '2026-04-01',
  former: [{ host: 'old.example.com', until: '2026-02-28' }],
};

function history() {
  return sourceWith([oldWeb, mergedOn('2026-02-10')], [web, mergedOn('2026-04-01')]);
}

function dashboard(migrations: Migration[], since: string, until: string, source = history()) {
  const ports = portsOver({ pullRequests: source, repositories: finding(web), migrations });
  return readPullRequests(ports, { family: 'pr', period: 'monthly', since, until }, now);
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

  expect(result.rows[1]).toEqual({ period: '2026-03', n: 0, partial: true, migrationGap: true, noCountedDays: true });
});

test('aPartialPeriodKeepsItsValueAndItsLowSampleFlag', async () => {
  const source = sourceWith([oldWeb, []], [web, mergedOn('2026-03-15')]);

  const result = await mergedPerPeriod(source, [hostWide], { metric: 'prSize', statistic: 'median' });

  expect(result.rows[1]).toEqual({
    period: '2026-03',
    n: 1,
    value: 1,
    partial: true,
    migrationGap: true,
    lowSample: true,
  });
});

test('onlyTheDaysOfAPeriodInsideTheRangeDecideWhetherItIsPartial', async () => {
  const result = await mergedPerPeriod(history(), [hostWide], { since: '2026-03-10' });

  expect(result.rows[0]?.migrationGap).toBeUndefined();
});

test('aPeriodKeepsItsValueWhenOnePooledRepositoryHasCountedDays', async () => {
  const source = sourceWith([web, []], [api, mergedOn('2026-03-05')]);
  const own: Migration = { repository: web, from: '2026-04-01' };

  const result = await mergedPerPeriod(source, [own], {}, [web, api]);

  expect(result.rows[1]).toEqual({ period: '2026-03', n: 1, value: 1, partial: true, migrationGap: true });
});

test('aFromOnlyEntryLeavesOutEverythingBeforeItEvenWithoutAFormerRepository', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10', '2026-03-09', '2026-03-10')]);

  const result = await mergedPerPeriod(source, [onlyFrom]);

  expect(result.rows.map((row) => row.value)).toEqual([undefined, 1, 0]);
  expect(result.migration).toEqual({ repositories: ['team/web'], treatedAsNew: [], notFound: [] });
});

test('theSingleValueOverARangeIsMarkedPartial', async () => {
  const merged = await metricOf(dashboard([marchGap], '2026-02-01', '2026-04-30'), 'prsMerged');

  expect(merged?.singleValue).toEqual({ n: 2, values: { total: 2 }, parts: [2], partial: true, migrationGap: true });
});

test('theSingleValueOverARangeInsideAGapHasNoValue', async () => {
  const comments = await metricOf(dashboard([marchGap], '2026-03-01', '2026-03-31'), 'comments');

  expect(comments?.singleValue).toEqual({
    n: 0,
    values: {},
    partial: true,
    migrationGap: true,
    noCountedDays: true,
  });
});

test('theDistributionOverARangeAcrossGapDaysIsMarkedPartial', async () => {
  const waiting = await metricOf(dashboard([marchGap], '2026-02-01', '2026-04-30'), 'reviewWaitingTime');

  expect(panelOf(waiting, 'distribution')?.distribution).toMatchObject({ n: 2, partial: true });
});

test('dashboardPeriodsInAGapHaveNoValue', async () => {
  const merged = await metricOf(dashboard([marchGap], '2026-02-01', '2026-04-30'), 'prsMerged');

  expect(merged?.rows[1]).toEqual({
    period: '2026-03',
    since: '2026-03-01',
    until: '2026-03-31',
    n: 0,
    values: {},
    partial: true,
    migrationGap: true,
    noCountedDays: true,
  });
});

test('theDashboardSaysThatAMigrationWasApplied', async () => {
  const result = await dashboard([hostWide], '2026-02-01', '2026-04-30');

  expect(result.panels).toContainEqual({
    kind: 'migration',
    migration: { repositories: ['team/web'], treatedAsNew: [], notFound: [] },
  });
});

test('aMigratedDashboardNamesOnlyTheSelectedRepositories', async () => {
  const result = await dashboard([hostWide], '2026-02-01', '2026-04-30');

  expect(result.repositories).toEqual(['team/web']);
});

test('anOverallValueOverAGapIsPartial', async () => {
  const ports = portsOver({ pullRequests: history(), repositories: finding(web), migrations: [hostWide] });

  const result = await queryMetric(
    ports,
    {
      family: 'pr',
      metric: 'prsMerged',
      statistic: 'total',
      period: 'overall',
      since: '2026-02-01',
      until: '2026-04-30',
    },
    now,
  );

  expect(result.rows).toEqual([{ period: 'overall', n: 2, value: 2, partial: true, migrationGap: true }]);
});

test('datesThatFollowOnEachOtherLeaveNoGap', async () => {
  const seamless: Migration = {
    host: 'new.ghe.com',
    from: '2026-03-10',
    former: [{ host: 'old.example.com', until: '2026-03-09' }],
  };

  const result = await mergedPerPeriod(history(), [seamless]);

  expect(result.rows.filter((row) => row.partial)).toEqual([]);
});

test('aHostWideFromOnlyEntryAppliesToEveryRepositoryItCovers', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10', '2026-04-01')]);

  const result = await mergedPerPeriod(source, [{ host: 'new.ghe.com', from: '2026-04-01' }]);

  expect(result.rows.map((row) => row.value)).toEqual([undefined, undefined, 1]);
});
