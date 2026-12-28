import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import { InMemoryExportStore, InMemoryRepositoryFinder } from '#src/domain/index.ts';
import { queryMetric } from '#src/domain/features/query-metric/query-metric.ts';
import {
  hostWide,
  mergedOn,
  mergedPerPeriod,
  now,
  oldWeb,
  sourceWith,
  web,
} from '#test/domain/repositories/merged-per-period.ts';
import { exported } from '#test/domain/export-history/export-fixtures.ts';

const request = {
  family: 'pr',
  metric: 'prsMerged',
  statistic: 'total',
  period: 'monthly',
  since: '2026-02-01',
  until: '2026-04-30',
};

test('queryingAnExportGivesTheSameResultAsQueryingTheServerWithoutAskingIt', async () => {
  const source = sourceWith(
    [oldWeb, mergedOn('2025-12-01', '2026-02-10', '2026-02-11')],
    [web, mergedOn('2026-04-01')],
  );
  const store = new InMemoryExportStore();
  const fromServer = await mergedPerPeriod(source, [hostWide]);
  await exported({ source, store });
  source.failRepository(oldWeb, new DataError('the host is gone'));

  const ports = {
    pullRequests: source,
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: store.declared([hostWide]),
    exports: store,
  };
  const fromExport = await queryMetric(ports, request, now);

  expect(fromExport).toEqual(fromServer);
});
