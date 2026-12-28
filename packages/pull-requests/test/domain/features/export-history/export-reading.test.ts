import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryExportStore,
  InMemoryRepositoryFinder,
  StaleExportError,
  type Migration,
} from '#src/domain/index.ts';
import { DataError, type DashboardProgress } from '@fluxion/insight';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import { queryPullRequestCount } from '#src/domain/features/count/count-query.ts';
import { api, hostWide, mergedOn, now, oldWeb, sourceWith, web } from '#test/domain/repositories/merged-per-period.ts';

const file = 'web.json';
const named: Migration = {
  repository: web,
  from: '2026-03-10',
  former: [{ repository: oldWeb, until: '2026-03-07', file }],
};
const monthly = {
  family: 'pr',
  metric: 'prsMerged',
  statistic: 'total',
  period: 'monthly',
  since: '2026-02-01',
  until: '2026-04-30',
};

function portsWith(store: InMemoryExportStore, migrations: Migration[] = [named], repositories = [web]) {
  return {
    pullRequests: sourceWith([web, mergedOn('2026-04-01')]),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(...repositories),
    migrations,
    exports: store,
  };
}

function storeWith(until: string, repository = oldWeb): InMemoryExportStore {
  const store = new InMemoryExportStore();
  store.put(file, { repository, until, pullRequests: mergedOn('2026-02-10', '2026-03-08') });
  return store;
}

test('onlyTheDeclaredDaysOfAnExportAreRead', async () => {
  const result = await queryMetric(portsWith(storeWith('2026-03-31')), monthly, now);

  expect(result.rows.map((row) => row.value)).toEqual([1, 0, 1]);
});

test('aMissingExportFailsTheQueryEvenThoughTheServerCouldAnswer', async () => {
  const result = queryMetric(portsWith(new InMemoryExportStore()), monthly, now);

  await expect(result).rejects.toThrow(
    new DataError('team/web: former repository old.example.com/team/web: Export web.json was not found'),
  );
});

test('anExportThatEndsBeforeUntilFailsTheQuery', async () => {
  const result = queryMetric(portsWith(storeWith('2026-03-06')), monthly, now);

  await expect(result).rejects.toThrow(
    new StaleExportError(
      { file, completeThrough: '2026-03-06', neededThrough: '2026-03-07' },
      'team/web: former repository old.example.com/team/web: ',
    ),
  );
  await expect(result).rejects.toMatchObject({
    stale: { file, completeThrough: '2026-03-06', neededThrough: '2026-03-07' },
  });
});

test('anExportOfAnotherRepositoryFailsTheQuery', async () => {
  const result = queryMetric(portsWith(storeWith('2026-03-07', api)), monthly, now);

  await expect(result).rejects.toThrow('Export web.json holds new.ghe.com/team/api, not old.example.com/team/web');
});

test('aNamedExportCannotBeIgnoredWhenNothingCanReadIt', async () => {
  const ports = {
    pullRequests: sourceWith(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [named],
  };

  const result = queryMetric(ports, monthly, now);

  await expect(result).rejects.toThrow('Export web.json cannot be read here');
});

test('aRepositoryRecordedAsNotFoundIsNewWithoutAskingTheServer', async () => {
  const recorded: Migration = {
    host: 'new.ghe.com',
    from: '2026-03-10',
    former: [{ host: 'old.example.com', until: '2026-03-07', notFound: ['Team/Web'] }],
  };
  const ports = portsWith(new InMemoryExportStore(), [recorded]);
  ports.pullRequests.failRepository(oldWeb, new DataError('the host is gone'));

  const result = await queryMetric(ports, monthly, now);

  expect(result.migration).toEqual({ repositories: [], treatedAsNew: ['team/web'], notFound: [] });
});

test('aRepositoryNotRecordedUnderAHostWideEntryIsStillReadFromTheServer', async () => {
  const recorded: Migration = {
    host: 'new.ghe.com',
    from: hostWide.from,
    former: [{ host: 'old.example.com', until: '2026-03-07', files: { 'team/api': file }, notFound: ['team/other'] }],
  };
  const ports = portsWith(new InMemoryExportStore(), [recorded]);
  ports.pullRequests.set(oldWeb, mergedOn('2026-02-10'));

  const result = await queryMetric(ports, monthly, now);

  expect(result.rows.map((row) => row.value)).toEqual([1, 0, 1]);
});

test('theCountComesFromTheExport', async () => {
  const result = await queryPullRequestCount(
    portsWith(storeWith('2026-03-07')),
    { since: '2026-02-01', until: '2026-04-30' },
    now,
  );

  expect(result.count).toBe(2);
});

test('theDashboardProgressCompletesWhenHistoryComesFromAnExport', async () => {
  const ports = portsWith(storeWith('2026-03-07'));
  const cached = new CachingPullRequestSource(ports.pullRequests, new InMemoryCache(), () => now);
  const reported: DashboardProgress[] = [];
  const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-04-30' };

  await readPullRequests({ ...ports, pullRequests: cached }, request, now, (progress) => reported.push(progress));

  expect(reported.at(-1)).toEqual({ fetchedMonths: 3, totalMonths: 3 });
});
