import { expect, test } from 'vitest';
import { InMemoryLocalCache, InMemoryRepositoryFinder } from '../../../src/domain/index.js';
import { saveRangeToLocalCache } from '../../../src/domain/local-cache/save-range.js';
import { mergedOn, sourceWith, web } from '../repositories/migration-fixtures.js';

const now = new Date('2026-05-20T12:00:00Z');
const april = { since: '2026-04-01', until: '2026-04-30' };

function world() {
  const source = sourceWith([web, mergedOn('2026-03-15', '2026-04-10', '2026-05-10')]);
  const localCache = new InMemoryLocalCache();
  const ports = { pullRequests: source, repositories: new InMemoryRepositoryFinder(web), localCache };
  return { source, localCache, ports };
}

test('everyEndedMonthOfTheRangeIsSavedWhole', async () => {
  const { localCache, ports } = world();

  await saveRangeToLocalCache(ports, { since: '2026-04-15', until: '2026-05-20' }, now);

  expect(localCache.savedPullRequests(web, april)?.map((pr) => pr.mergedAt)).toEqual(['2026-04-10T10:00:00Z']);
});

test('theMonthInProgressIsNeverSaved', async () => {
  const { ports } = world();

  const outcomes = await saveRangeToLocalCache(ports, { since: '2026-04-15', until: '2026-05-20' }, now);

  expect(outcomes).toEqual([{ status: 'saved', repository: 'new.ghe.com/team/web', days: april, pullRequests: 1 }]);
});

test('aMonthAlreadyInTheLocalCacheIsSkipped', async () => {
  const { localCache, ports } = world();
  await localCache.write(web, april, []);

  const outcomes = await saveRangeToLocalCache(ports, { since: '2026-04-01', until: '2026-04-30' }, now);

  expect({ outcomes, kept: localCache.savedPullRequests(web, april) }).toEqual({
    outcomes: [{ status: 'skipped', repository: 'new.ghe.com/team/web', days: april }],
    kept: [],
  });
});

test('forceSavesAMonthAlreadyInTheLocalCacheAgain', async () => {
  const { localCache, ports } = world();
  await localCache.write(web, april, []);

  await saveRangeToLocalCache(ports, { since: '2026-04-01', until: '2026-04-30', force: true }, now);

  expect(localCache.savedPullRequests(web, april)).toHaveLength(1);
});

test('eachOutcomeIsReportedAsItHappens', async () => {
  const { ports } = world();
  const reported: string[] = [];

  await saveRangeToLocalCache(ports, { since: '2026-03-01', until: '2026-04-30' }, now, (outcome) =>
    reported.push(outcome.days.since),
  );

  expect(reported.sort()).toEqual(['2026-03-01', '2026-04-01']);
});

test('aDamagedEntryIsSavedAgainWithoutForce', async () => {
  const { localCache, ports } = world();
  localCache.writeDamaged(web, april);

  await saveRangeToLocalCache(ports, { since: '2026-04-01', until: '2026-04-30' }, now);

  expect(localCache.savedPullRequests(web, april)).toHaveLength(1);
});

test('anOutdatedEntryIsSavedAgainWithoutForce', async () => {
  const { localCache, ports } = world();
  localCache.writeOutdated(web, april);

  await saveRangeToLocalCache(ports, { since: '2026-04-01', until: '2026-04-30' }, now);

  expect(localCache.savedPullRequests(web, april)).toHaveLength(1);
});

test('aRangeReadInATimeZoneSavesEveryEndedMonthItsUtcDatesReach', async () => {
  const { ports } = world();

  const outcomes = await saveRangeToLocalCache(
    ports,
    { since: '2026-04-01', until: '2026-04-30', timeZone: 'Europe/Warsaw' },
    now,
  );

  expect(outcomes.map((outcome) => outcome.days.since).sort()).toEqual(['2026-03-01', '2026-04-01']);
});
