import { expect, test } from 'vitest';
import {
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemoryRepositoryFinder,
  type Migration,
} from '../../../src/domain/index.js';
import { saveRangeToLocalCache } from '../../../src/domain/local-cache/save-range.js';
import { mergedOn, now, oldWeb, sourceWith, web } from '../repositories/migration-fixtures.js';

const named: Migration = { repository: web, from: '2026-03-10', former: [{ repository: oldWeb, until: '2026-03-07' }] };

function portsWith(migration: Migration, exports = new InMemoryExportStore()) {
  return {
    pullRequests: sourceWith([web, mergedOn('2026-03-12')], [oldWeb, mergedOn('2026-03-02')]),
    repositories: new InMemoryRepositoryFinder(web),
    migrations: [migration],
    exports,
    localCache: new InMemoryLocalCache(),
  };
}

test('aMonthAMigrationReadsInPartIsSavedForTheDaysEachLocationIsReadFor', async () => {
  const ports = portsWith(named);

  const outcomes = await saveRangeToLocalCache(ports, { since: '2026-03-20', until: '2026-03-31' }, now);

  expect(outcomes).toEqual([
    {
      status: 'saved',
      repository: 'old.example.com/team/web',
      days: { since: '2026-03-01', until: '2026-03-07' },
      pullRequests: 1,
    },
    {
      status: 'saved',
      repository: 'new.ghe.com/team/web',
      days: { since: '2026-03-10', until: '2026-03-31' },
      pullRequests: 1,
    },
  ]);
});

test('aFormerRepositoryWithAnExportIsNotSaved', async () => {
  const exports = new InMemoryExportStore();
  exports.put('web.json', { repository: oldWeb, until: '2026-03-07', pullRequests: [] });
  const exported: Migration = { ...named, former: [{ repository: oldWeb, until: '2026-03-07', file: 'web.json' }] };

  const outcomes = await saveRangeToLocalCache(
    portsWith(exported, exports),
    { since: '2026-03-01', until: '2026-03-31' },
    now,
  );

  expect(outcomes.map((outcome) => outcome.repository)).toEqual(['new.ghe.com/team/web']);
});

test('aLocationIsNotSavedForMonthsTheMigrationDoesNotReadItFor', async () => {
  const outcomes = await saveRangeToLocalCache(portsWith(named), { since: '2026-04-01', until: '2026-04-30' }, now);

  expect(outcomes.map((outcome) => outcome.repository)).toEqual(['new.ghe.com/team/web']);
});

test('aSavedFormerRepositoryIsMarkedAsFormerInTheLocalCache', async () => {
  const ports = portsWith(named);

  await saveRangeToLocalCache(ports, { since: '2026-03-01', until: '2026-03-31' }, now);

  const usage = await ports.localCache.usage();
  expect(Object.fromEntries(usage.map(({ repository, former }) => [repository.host, former]))).toEqual({
    'old.example.com': true,
    'new.ghe.com': false,
  });
});
