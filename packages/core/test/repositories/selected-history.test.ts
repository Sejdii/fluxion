import { expect, test } from 'vitest';
import { InMemoryPullRequestSource, InMemoryRepositoryFinder, UsageError, type Migration, type RepositoryRef } from '../../src/index.js';
import { selectedHistoryOf } from '../../src/repositories/selected-history.js';
import { api, hostWide, mergedOn, oldWeb, sourceWith, web } from './migration-fixtures.js';

const spring = { since: '2026-02-01', until: '2026-04-30' };

function historyOf(source: InMemoryPullRequestSource, migrations: Migration[] = [], repositories: RepositoryRef[] = [web]) {
  return selectedHistoryOf({ pullRequests: source, repositories: new InMemoryRepositoryFinder(...repositories), migrations });
}

function migrated() {
  return sourceWith([oldWeb, mergedOn('2026-02-10', '2026-03-09')], [web, mergedOn('2026-03-09', '2026-04-01')]);
}

test('pullRequestsArePooledAcrossTheSelectedRepositories', async () => {
  const source = sourceWith([web, mergedOn('2026-02-10')], [api, mergedOn('2026-03-05')]);
  const history = await historyOf(source, [], [web, api]);

  const pullRequests = await history.pullRequestsIn(spring);

  expect(pullRequests.map((pullRequest) => pullRequest.mergedAt)).toEqual(['2026-02-10T10:00:00Z', '2026-03-05T10:00:00Z']);
});

test('aMigratedRepositoryReadsEachLocationOnlyForItsOwnDays', async () => {
  const history = await historyOf(migrated(), [hostWide]);

  const pullRequests = await history.pullRequestsIn(spring);

  expect(pullRequests.map((pullRequest) => pullRequest.mergedAt)).toEqual(['2026-02-10T10:00:00Z', '2026-04-01T10:00:00Z']);
});

test('theCountCoversTheSameDaysAsTheReads', async () => {
  const history = await historyOf(migrated(), [hostWide]);

  const count = await history.countIn(spring);

  expect(count).toBe(2);
});

test('aSpanWithGapDaysIsPartial', async () => {
  const history = await historyOf(migrated(), [hostWide]);

  const coverage = history.coverageOf({ since: '2026-03-01', until: '2026-03-31' });

  expect(coverage).toEqual({ partial: true });
});

test('theHistoryNamesTheSelectedRepositories', async () => {
  const history = await historyOf(migrated(), [hostWide]);

  expect(history.repositories).toEqual([web]);
});

test('theHistorySaysWhichMigrationWasApplied', async () => {
  const history = await historyOf(migrated(), [hostWide]);

  expect(history.migration).toEqual({ repositories: ['team/web'], treatedAsNew: [], notFound: [] });
});

test('repositoriesOnDifferentHostsHaveNoSelectedHistory', async () => {
  const result = historyOf(migrated(), [], [web, oldWeb]);

  await expect(result).rejects.toThrow(UsageError);
});
