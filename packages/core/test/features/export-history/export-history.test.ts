import { expect, test } from 'vitest';
import { DataError, InMemoryExportStore, InMemoryRepositoryFinder } from '../../../src/index.js';
import { queryMetric } from '../../../src/features/query-metric/query-metric.js';
import {
  hostWide,
  mergedOn,
  mergedPerPeriod,
  now,
  oldWeb,
  sourceWith,
  web,
} from '../../repositories/migration-fixtures.js';
import { exported } from '../../../../pull-requests/test/domain/export-history/export-fixtures.js';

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
    repositories: new InMemoryRepositoryFinder(web),
    migrations: store.declared([hostWide]),
    exports: store,
  };
  const fromExport = await queryMetric(ports, request, now);

  expect(fromExport).toEqual(fromServer);
});
