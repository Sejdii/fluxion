import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryRepositoryFinder,
  type Migration,
} from '#src/domain/index.ts';
import type { DashboardProgress } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { queryPullRequestCount } from '#src/domain/features/count/count-query.ts';
import {
  hostWide,
  mergedOn,
  mergedPerPeriod,
  now,
  oldWeb,
  sourceWith,
  web,
} from '#test/domain/repositories/merged-per-period.ts';

const totals = (rows: { period: string; value?: number | undefined }[]) => rows.map((row) => [row.period, row.value]);

test('historyIsReadFromTheFormerRepositoryBeforeTheMigrationAndFromTheCurrentOneAfter', async () => {
  const source = sourceWith([oldWeb, mergedOn('2026-02-10', '2026-02-11')], [web, mergedOn('2026-04-01')]);

  const result = await mergedPerPeriod(source, [hostWide]);

  expect(totals(result.rows)).toEqual([
    ['2026-02', 2],
    ['2026-03', 0],
    ['2026-04', 1],
  ]);
});

test('untilAndFromAreInclusiveAndEverythingElseOfEachLocationIsIgnored', async () => {
  const source = sourceWith(
    [oldWeb, mergedOn('2026-03-07', '2026-03-08', '2026-03-20')],
    [web, mergedOn('2026-02-01', '2026-03-09', '2026-03-10')],
  );

  const result = await mergedPerPeriod(source, [hostWide], {
    period: 'daily',
    since: '2026-03-07',
    until: '2026-03-10',
  });

  expect(totals(result.rows)).toEqual([
    ['2026-03-07', 1],
    ['2026-03-08', undefined],
    ['2026-03-09', undefined],
    ['2026-03-10', 1],
  ]);
});

test('aBoundaryThatSplitsAMonthHoldsThroughTheMonthCache', async () => {
  const source = sourceWith(
    [oldWeb, mergedOn('2026-03-07', '2026-03-20')],
    [web, mergedOn('2026-03-09', '2026-03-10')],
  );
  source.limitSearchTo(1);
  const cached = new CachingPullRequestSource(source, new InMemoryCache(), () => now);
  const ports = {
    pullRequests: cached,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [hostWide],
  };
  const march = {
    family: 'pr',
    metric: 'prsMerged',
    statistic: 'total',
    period: 'monthly',
    since: '2026-03-01',
    until: '2026-03-31',
  };

  const first = await queryMetric(ports, march, now);
  const second = await queryMetric(ports, march, now);

  expect([first.rows[0]?.n, second.rows[0]?.n]).toEqual([2, 2]);
});

test('aChainOfFormerRepositoriesIsReadWholeEachWithItsOwnDates', async () => {
  const oldest = { host: 'github.com', owner: 'legacy', name: 'site' };
  const migration: Migration = {
    repository: web,
    from: '2026-04-01',
    former: [
      { repository: oldWeb, from: '2026-03-01', until: '2026-03-31' },
      { repository: oldest, until: '2026-02-28' },
    ],
  };
  const source = sourceWith(
    [oldest, mergedOn('2026-02-10', '2026-03-05')],
    [oldWeb, mergedOn('2026-02-11', '2026-03-06', '2026-03-07')],
    [web, mergedOn('2026-03-08', '2026-04-02', '2026-04-03', '2026-04-04')],
  );

  const result = await mergedPerPeriod(source, [migration]);

  expect(totals(result.rows)).toEqual([
    ['2026-02', 1],
    ['2026-03', 2],
    ['2026-04', 3],
  ]);
});

test('aPerRepositoryEntryReplacesTheHostWideOne', async () => {
  const renamed = { host: 'old.example.com', owner: 'legacy', name: 'site' };
  const own: Migration = {
    repository: web,
    from: '2026-04-01',
    former: [{ repository: renamed, until: '2026-03-31' }],
  };
  const source = sourceWith(
    [oldWeb, mergedOn('2026-02-01')],
    [renamed, mergedOn('2026-03-20', '2026-03-21')],
    [web, []],
  );

  const result = await mergedPerPeriod(source, [hostWide, own]);

  expect(totals(result.rows)).toEqual([
    ['2026-02', 0],
    ['2026-03', 2],
    ['2026-04', 0],
  ]);
});

test('entriesMatchRegardlessOfLetterCase', async () => {
  const shouted: Migration = {
    repository: { host: 'NEW.ghe.com', owner: 'Team', name: 'WEB' },
    from: '2026-03-10',
    former: [{ repository: oldWeb, until: '2026-03-07' }],
  };
  const source = sourceWith([oldWeb, mergedOn('2026-02-10')], [web, []]);

  const result = await mergedPerPeriod(source, [shouted]);

  expect(result.rows[0]?.value).toBe(1);
});

test('entriesOfRepositoriesThatAreNotSelectedCauseNoFailure', async () => {
  const unrelated: Migration = {
    repository: { host: 'new.ghe.com', owner: 'team', name: 'other' },
    from: '2026-03-10',
    former: [{ repository: { host: 'gone.example.com', owner: 'a', name: 'b' }, until: '2026-03-07' }],
  };
  const source = sourceWith([web, mergedOn('2026-02-10')]);

  const result = await mergedPerPeriod(source, [unrelated]);

  expect(result.migration).toBeUndefined();
  expect(result.rows[0]?.value).toBe(1);
});

test('theDashboardReadsHistoryForTheSelectedRange', async () => {
  const source = sourceWith(
    [oldWeb, mergedOn('2026-01-10', '2026-02-10')],
    [web, mergedOn('2026-01-11', '2026-04-01')],
  );
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [hostWide],
  };

  const result = await readPullRequests(
    ports,
    { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-04-30' },
    now,
  );

  const merged = result.metrics.find((metric) => metric.id === 'prsMerged');
  expect(merged?.singleValue.values['total']).toBe(2);
});

test('theCountCoversTheLocationsAndDatesActuallyRead', async () => {
  const source = sourceWith(
    [oldWeb, mergedOn('2026-02-10', '2026-03-08')],
    [web, mergedOn('2026-02-11', '2026-04-01')],
  );
  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [hostWide],
  };

  const result = await queryPullRequestCount(ports, { since: '2026-02-01', until: '2026-04-30' }, now);

  expect(result.count).toBe(2);
});

test('theProgressCoversOnlyTheMonthsThatAreRead', async () => {
  const gapOverMarch: Migration = {
    host: 'new.ghe.com',
    from: '2026-04-01',
    former: [{ host: 'old.example.com', until: '2026-02-28' }],
  };
  const cached = new CachingPullRequestSource(sourceWith([oldWeb, []], [web, []]), new InMemoryCache(), () => now);
  const ports = {
    pullRequests: cached,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [gapOverMarch],
  };
  const reported: DashboardProgress[] = [];
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-04-30' };

  await readPullRequests(ports, request, now, (progress) => reported.push(progress));

  expect([reported[0], reported.at(-1)]).toEqual([
    { fetchedMonths: 0, totalMonths: 2 },
    { fetchedMonths: 2, totalMonths: 2 },
  ]);
});

test('aChainThatWasNotCheckedStillReadsNoDayTwice', async () => {
  const oldest = { host: 'github.com', owner: 'team', name: 'web' };
  const chain: Migration = {
    host: 'new.ghe.com',
    from: '2026-04-01',
    former: [
      { host: 'old.example.com', until: '2026-03-31' },
      { host: 'github.com', until: '2026-02-28' },
    ],
  };
  const source = sourceWith(
    [oldest, mergedOn('2026-02-10')],
    [oldWeb, mergedOn('2026-02-10', '2026-03-05')],
    [web, []],
  );

  const result = await mergedPerPeriod(source, [chain]);

  expect(totals(result.rows)).toEqual([
    ['2026-02', 1],
    ['2026-03', 1],
    ['2026-04', 0],
  ]);
});

test('theMonthCacheReadsNothingOutsideTheWindow', async () => {
  const cached = new CachingPullRequestSource(
    sourceWith([web, mergedOn('2026-02-10', '2026-03-10')]),
    new InMemoryCache(),
    () => now,
  );

  const result = await cached.mergedPullRequests(web, { since: '2026-02-01', until: '2026-03-31' }, undefined, {
    window: { since: '2026-03-01' },
  });

  expect(result.map((pullRequest) => pullRequest.mergedAt)).toEqual(['2026-03-10T10:00:00Z']);
});
