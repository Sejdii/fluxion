import { expect, test } from 'vitest';
import { DataError } from '@fluxion/insight';
import { InMemoryExportStore, type Migration } from '#src/domain/index.ts';
import { api, hostWide, mergedOn, oldWeb, sourceWith, web } from '#test/domain/repositories/migration-fixtures.ts';
import { exported } from '#test/domain/export-history/export-fixtures.ts';

const oldApi = { ...api, host: 'old.example.com' };
const named: Migration = { repository: web, from: '2026-03-10', former: [{ repository: oldWeb, until: '2026-03-07' }] };
const file = 'exports/old.example.com/team/web.json';

test('aRerunSkipsWhatIsAlreadyExportedOrKnownMissingWithoutAskingTheServer', async () => {
  const source = sourceWith([oldWeb, []]);
  const store = new InMemoryExportStore();
  await exported({ source, store, repositories: [web, api] });
  source.failWith(new DataError('the host is gone'));

  const outcomes = await exported({ source, store, repositories: [web, api] });

  expect(outcomes.map((outcome) => outcome.status)).toEqual(['skipped', 'skipped']);
});

test('aRerunContinuesWithWhatFailedBefore', async () => {
  const source = sourceWith([oldWeb, []], [oldApi, []]);
  const store = new InMemoryExportStore();
  source.failRepository(oldApi, new DataError('rate limit'));
  await exported({ source, store, repositories: [api, web] });

  const outcomes = await exported({ source: sourceWith([oldApi, []]), store, repositories: [api, web] });

  expect(outcomes.map((outcome) => outcome.status)).toEqual(['saved', 'skipped']);
});

test('aFailureIsReportedWithItsReason', async () => {
  const source = sourceWith([oldWeb, []]);
  source.failRepository(oldWeb, new DataError('rate limit'));

  const outcomes = await exported({ source, store: new InMemoryExportStore() });

  expect(outcomes).toEqual([
    { status: 'failed', repository: 'team/web', former: 'old.example.com/team/web', reason: 'rate limit' },
  ]);
});

test('forceExportsAgain', async () => {
  const store = new InMemoryExportStore();
  await exported({ source: sourceWith([oldWeb, []]), store });

  await exported({ source: sourceWith([oldWeb, mergedOn('2026-02-10')]), store, force: true });

  expect((await store.load(file)).pullRequests).toHaveLength(1);
});

test('aFailedRefetchKeepsTheExistingExportAndRecord', async () => {
  const source = sourceWith([oldWeb, mergedOn('2026-02-10')]);
  const store = new InMemoryExportStore();
  await exported({ source, store });
  source.failMonth('2026-02', new DataError('rate limit'));

  await exported({ source, store, force: true });

  expect([(await store.load(file)).pullRequests.length, store.declared([hostWide])]).toEqual([
    1,
    [
      {
        ...hostWide,
        former: [{ host: 'old.example.com', until: '2026-03-07', files: { 'team/web': file }, notFound: [] }],
      },
    ],
  ]);
});

test('aFormerRepositoryThatHasAnExportButIsNoLongerFoundKeepsIt', async () => {
  const store = new InMemoryExportStore();
  await exported({ source: sourceWith([oldWeb, []]), store });

  const outcomes = await exported({ source: sourceWith(), store, force: true });

  expect(outcomes).toMatchObject([{ status: 'failed', reason: 'was not found' }]);
});

test('forceReplacesANotFoundRecordOnceTheRepositoryIsFound', async () => {
  const store = new InMemoryExportStore();
  await exported({ source: sourceWith(), store });

  await exported({ source: sourceWith([oldWeb, []]), store, force: true });

  expect(store.declared([hostWide])).toEqual([
    {
      ...hostWide,
      former: [{ host: 'old.example.com', until: '2026-03-07', files: { 'team/web': file }, notFound: [] }],
    },
  ]);
});

test('aNamedFormerRepositoryThatDoesNotExistFails', async () => {
  const outcomes = await exported({ source: sourceWith(), store: new InMemoryExportStore(), migrations: [named] });

  expect(outcomes).toMatchObject([{ status: 'failed', reason: 'was not found' }]);
});

test('aFailureToSaveIsReported', async () => {
  const store = new InMemoryExportStore();
  store.failSavesWith(new DataError('disk full'));

  const outcomes = await exported({ source: sourceWith([oldWeb, []]), store });

  expect(outcomes).toMatchObject([{ status: 'failed', reason: 'disk full' }]);
});

test('anUnexpectedFailureIsNotReportedAsAnOutcome', async () => {
  const store = new InMemoryExportStore();
  store.failSavesWith(new TypeError('boom'));

  await expect(exported({ source: sourceWith([oldWeb, []]), store })).rejects.toThrow(TypeError);
});

test('aLocationWhoseUntilHasNotPassedIsNotExported', async () => {
  const future: Migration = {
    repository: web,
    from: '2027-01-01',
    former: [{ repository: oldWeb, until: '2026-06-20' }],
  };

  const outcomes = await exported({
    source: sourceWith([oldWeb, []]),
    store: new InMemoryExportStore(),
    migrations: [future],
  });

  expect(outcomes).toMatchObject([
    { status: 'failed', reason: 'cannot be exported before 2026-06-20, its last day, has passed' },
  ]);
});

test('anEntryWithoutFormerRepositoriesIsLeftAsItWas', async () => {
  const bare: Migration = { repository: api, from: '2026-03-10' };

  expect(new InMemoryExportStore().declared([bare])).toEqual([bare]);
});

test('aNamedFormerRepositoryIsNeverRecordedAsNotFound', async () => {
  const store = new InMemoryExportStore();

  await exported({ source: sourceWith(), store, migrations: [named] });

  expect(store.declared([named])).toEqual([named]);
});

test('aRecordOfANamedFormerRepositoryIsWrittenToItsFile', async () => {
  const store = new InMemoryExportStore();

  await exported({ source: sourceWith([oldWeb, []]), store, migrations: [named] });

  expect(store.declared([named])).toEqual([{ ...named, former: [{ repository: oldWeb, until: '2026-03-07', file }] }]);
});

test('aRecordBelongsOnlyToTheSpanWithItsUntil', async () => {
  const twice: Migration = {
    repository: web,
    from: '2026-05-01',
    former: [
      { repository: oldWeb, until: '2026-02-28' },
      { repository: oldWeb, from: '2026-04-01', until: '2026-04-30' },
    ],
  };
  const store = new InMemoryExportStore();
  await store.recordFile({ current: web, former: oldWeb, until: '2026-02-28', scope: 'repository' }, file);

  expect(store.declared([twice])).toMatchObject([{ former: [{ file }, { until: '2026-04-30' }] }]);
});

test('aNotFoundRecordDoesNotChangeANamedEntry', async () => {
  const store = new InMemoryExportStore();

  await store.recordNotFound({ current: web, former: oldWeb, until: '2026-03-07', scope: 'repository' });

  expect(store.declared([named])).toEqual([named]);
});
