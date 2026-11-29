import { expect, test } from 'vitest';
import { InMemoryExportStore, InMemoryRepositoryFinder, UsageError, exportFormerHistory, type ExportOutcome, type Migration } from '../../../src/index.js';
import { api, hostWide, mergedOn, now, oldWeb, sourceWith, web } from '../../repositories/migration-fixtures.js';
import { exported } from './export-fixtures.js';

test('theWholeHistoryUpToUntilIsSaved', async () => {
  const source = sourceWith([oldWeb, mergedOn('2008-01-01', '2024-06-30', '2026-03-07', '2026-03-08')]);
  source.limitSearchTo(1);
  const store = new InMemoryExportStore();

  const outcomes = await exported({ source, store });

  expect(outcomes).toEqual([{ status: 'saved', repository: 'team/web', former: 'old.example.com/team/web', file: 'exports/old.example.com/team/web.json', pullRequests: 3, until: '2026-03-07' }]);
});

test('theExportRecordsItsRepositoryAndTheLastDayItIsCompleteThrough', async () => {
  const store = new InMemoryExportStore();

  await exported({ source: sourceWith([oldWeb, mergedOn('2026-02-10')]), store });

  const saved = await store.load('exports/old.example.com/team/web.json');
  expect(saved).toEqual({ repository: oldWeb, until: '2026-03-07', pullRequests: mergedOn('2026-02-10') });
});

test('everyLocationOfAChainIsExportedEvenTheOneReadFromALaterDay', async () => {
  const chain: Migration = { host: 'new.ghe.com', from: '2026-04-01', former: [{ host: 'old.example.com', from: '2026-03-01', until: '2026-03-31' }, { host: 'github.com', until: '2026-02-28' }] };
  const source = sourceWith([oldWeb, mergedOn('2026-01-05', '2026-03-05')], [{ ...web, host: 'github.com' }, mergedOn('2026-02-10')]);

  const outcomes = await exported({ source, store: new InMemoryExportStore(), migrations: [chain] });

  expect(outcomes).toMatchObject([
    { former: 'github.com/team/web', pullRequests: 1, until: '2026-02-28' },
    { former: 'old.example.com/team/web', pullRequests: 2, until: '2026-03-31' },
  ]);
});

test('aLocationDeclaredForTwoSpansIsSavedOnceThroughTheLaterOne', async () => {
  const there: Migration = { repository: web, from: '2026-05-01', former: [{ repository: oldWeb, until: '2026-02-28' }, { repository: oldWeb, from: '2026-04-01', until: '2026-04-30' }] };
  const source = sourceWith([oldWeb, mergedOn('2026-02-10', '2026-04-10')]);

  const outcomes = await exported({ source, store: new InMemoryExportStore(), migrations: [there] });

  expect(outcomes).toMatchObject([
    { pullRequests: 2, until: '2026-04-30' },
    { pullRequests: 2, until: '2026-04-30' },
  ]);
});

test('onlySelectedRepositoriesAreExportedAndOneWithoutAFormerRepositoryIsSaidSo', async () => {
  const own: Migration = { repository: web, from: '2026-03-10', former: [{ repository: oldWeb, until: '2026-03-07' }] };
  const unselected: Migration = { repository: { ...web, name: 'other' }, from: '2026-03-10', former: [{ repository: { ...oldWeb, name: 'other' }, until: '2026-03-07' }] };
  const source = sourceWith([oldWeb, []], [api, []]);

  const outcomes = await exported({ source, store: new InMemoryExportStore(), migrations: [own, unselected], repositories: [api, web] });

  expect(outcomes).toMatchObject([
    { status: 'noFormerRepository', repository: 'team/api' },
    { status: 'saved', repository: 'team/web' },
  ]);
});

test('anEntryWithoutFormerRepositoriesHasNothingToExport', async () => {
  const outcomes = await exported({ source: sourceWith(), store: new InMemoryExportStore(), migrations: [{ repository: web, from: '2026-03-10' }] });

  expect(outcomes).toEqual([{ status: 'noFormerRepository', repository: 'team/web' }]);
});

test('exportingWithoutAnyDeclaredMigrationIsAUsageError', async () => {
  const result = exported({ source: sourceWith(), store: new InMemoryExportStore(), migrations: [] });

  await expect(result).rejects.toThrow(UsageError);
});

test('aHostWideFormerRepositoryThatDoesNotExistIsReportedAsNotFound', async () => {
  const outcomes = await exported({ source: sourceWith([web, []]), store: new InMemoryExportStore(), migrations: [hostWide] });

  expect(outcomes).toEqual([{ status: 'notFound', repository: 'team/web', former: 'old.example.com/team/web' }]);
});

test('aFormerRepositorySharedByTwoRepositoriesIsSavedThroughTheLaterUntil', async () => {
  const sharedBy = (repository: typeof web, until: string): Migration => ({ repository, from: '2026-05-01', former: [{ repository: oldWeb, until }] });
  const source = sourceWith([oldWeb, mergedOn('2026-02-10', '2026-04-10')]);

  const outcomes = await exported({ source, store: new InMemoryExportStore(), migrations: [sharedBy(web, '2026-04-30'), sharedBy(api, '2026-02-28')], repositories: [web, api] });

  expect(outcomes).toMatchObject([{ until: '2026-04-30' }, { until: '2026-04-30' }]);
});

test('eachOutcomeIsReportedAsItFinishes', async () => {
  const store = new InMemoryExportStore();
  const ports = { pullRequests: sourceWith([oldWeb, []]), repositories: new InMemoryRepositoryFinder(web), migrations: [hostWide], exports: store };
  const reported: ExportOutcome[] = [];

  const outcomes = await exportFormerHistory(ports, {}, now, (outcome) => reported.push(outcome));

  expect(reported).toEqual(outcomes);
});
