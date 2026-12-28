import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import { InMemoryRepositoryFinder, type Migration } from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import {
  api,
  hostWide,
  mergedOn,
  mergedPerPeriod,
  oldWeb,
  sourceWith,
  web,
} from '#test/domain/repositories/merged-per-period.ts';

const named: Migration = { repository: web, from: '2026-03-10', former: [{ repository: oldWeb, until: '2026-03-07' }] };

test('aRepositoryFoundOnNoFormerHostIsNewAndReadInFull', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10', '2026-03-09')]);

  const result = await mergedPerPeriod(source, [hostWide]);

  expect(result.rows.map((row) => row.value)).toEqual([1, 1, 0]);
  expect(result.migration).toEqual({ repositories: [], treatedAsNew: ['team/web'], notFound: [] });
});

test('aFormerRepositoryMissingFromAHostWideChainContributesNothingAndIsNamed', async () => {
  const chain: Migration = {
    host: 'new.ghe.com',
    from: '2026-04-01',
    former: [
      { host: 'old.example.com', from: '2026-03-01', until: '2026-03-31' },
      { host: 'github.com', until: '2026-02-28' },
    ],
  };
  const source = sourceWith([oldWeb, mergedOn('2026-03-05')], [web, mergedOn('2026-02-10', '2026-04-02')]);

  const result = await mergedPerPeriod(source, [chain]);

  expect(result.rows.map((row) => row.value)).toEqual([0, 1, 1]);
  expect(result.migration).toEqual({ repositories: ['team/web'], treatedAsNew: [], notFound: ['github.com/team/web'] });
});

test('aMissingFormerRepositoryOfAPerRepositoryEntryFailsTheQuery', async () => {
  const result = mergedPerPeriod(sourceWith([web, []]), [named]);

  await expect(result).rejects.toThrow(
    new DataError('team/web: former repository old.example.com/team/web was not found'),
  );
});

test('aFailureToLookUpAFormerRepositoryNamesIt', async () => {
  const source = sourceWith([web, []]);
  source.failRepository(oldWeb, new DataError('gh is not logged in to old.example.com'));

  const result = mergedPerPeriod(source, [hostWide]);

  await expect(result).rejects.toThrow(
    'team/web: former repository old.example.com/team/web: gh is not logged in to old.example.com',
  );
});

test('aFailureToReadAFormerRepositoryNamesIt', async () => {
  const source = sourceWith([web, []], [oldWeb, []]);
  source.failMonth('2026-02', new DataError('rate limit'));

  const result = mergedPerPeriod(source, [hostWide], { until: '2026-02-28' });

  await expect(result).rejects.toThrow('team/web: former repository old.example.com/team/web: rate limit');
});

test('anUnexpectedFailureOfAFormerRepositoryIsNotWrapped', async () => {
  const source = sourceWith([web, []]);
  source.failRepository(oldWeb, new TypeError('boom'));

  await expect(mergedPerPeriod(source, [hostWide])).rejects.toThrow(TypeError);
});

test('currentRepositoriesStillNeedOneHostAndAFormerOneIsPointedOut', async () => {
  const ports = {
    pullRequests: sourceWith(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(api, oldWeb),
    migrations: [hostWide],
  };

  const result = queryMetric(
    ports,
    { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'overall' },
    new Date('2026-06-20T00:00:00Z'),
  );

  await expect(result).rejects.toThrow(
    'Repositories must all be on the same host. new.ghe.com: team/api; old.example.com: team/web. Choose repositories from one host. ' +
      'The migration declaration names old.example.com/team/web as a former repository; point the remote of its clone to the current repository',
  );
  await expect(result).rejects.toMatchObject({
    byHost: new Map([
      ['new.ghe.com', [api]],
      ['old.example.com', [oldWeb]],
    ]),
    former: [oldWeb],
  });
});

test('aClonePointingAtANamedFormerRepositoryIsPointedOut', async () => {
  const ports = {
    pullRequests: sourceWith(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(api, oldWeb),
    migrations: [named],
  };

  const result = queryMetric(
    ports,
    { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'overall' },
    new Date('2026-06-20T00:00:00Z'),
  );

  await expect(result).rejects.toThrow('names old.example.com/team/web as a former repository');
});

test('anEntryWithoutFormerRepositoriesAddsNoHintToTheMixedHostsError', async () => {
  const onlyFrom: Migration = { repository: api, from: '2026-03-10' };
  const ports = {
    pullRequests: sourceWith(),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(api, oldWeb),
    migrations: [onlyFrom],
  };

  const result = queryMetric(
    ports,
    { family: 'pr', metric: 'prsMerged', statistic: 'total', period: 'overall' },
    new Date('2026-06-20T00:00:00Z'),
  );

  await expect(result).rejects.toThrow(/Choose repositories from one host$/);
});
