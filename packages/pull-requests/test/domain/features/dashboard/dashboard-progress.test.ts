import { InMemoryPublicHolidays } from '@fluxion/insight';
import { readPullRequests } from '#test/domain/read-pull-requests.ts';
import { expect, test, vi } from 'vitest';
import {
  CachingPullRequestSource,
  InMemoryCache,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type RepositoryRef,
} from '#src/domain/index.ts';
import type { DashboardProgress } from '@fluxion/insight';

const app: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
const web: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'web' };
const now = new Date('2026-03-20T10:00:00Z');
const request = { family: 'pr', period: 'monthly', since: '2026-02-01', until: '2026-03-20' };

function setup(...repositories: RepositoryRef[]) {
  const source = new InMemoryPullRequestSource();
  const ports = {
    pullRequests: new CachingPullRequestSource(source, new InMemoryCache(), () => now),
    publicHolidays: new InMemoryPublicHolidays(),
    repositories: new InMemoryRepositoryFinder(...repositories),
  };
  const reported: DashboardProgress[] = [];
  const run = (since = request.since) =>
    readPullRequests(ports, { ...request, since }, now, (progress) => reported.push(progress));
  return { source, reported, run };
}

test('shouldReportEveryMonthOfTheSelectedRangeOnly', async () => {
  const { reported, run } = setup(app);

  await run();

  expect(reported).toEqual([
    { fetchedMonths: 0, totalMonths: 2 },
    { fetchedMonths: 1, totalMonths: 2 },
    { fetchedMonths: 2, totalMonths: 2 },
  ]);
});

test('shouldReportMonthsServedFromTheCache', async () => {
  const { reported, run } = setup(app);
  await run();
  reported.length = 0;

  await run();

  expect(reported.at(-1)).toEqual({ fetchedMonths: 2, totalMonths: 2 });
});

test('shouldCountAMonthOnlyOnceEveryRepositoryHasFetchedIt', async () => {
  const { source, reported, run } = setup(app, web);
  const release = source.holdMonth(web, '2026-03');

  const pending = run();
  await vi.waitFor(() => expect(reported.at(-1)).toEqual({ fetchedMonths: 1, totalMonths: 2 }));
  release();
  await pending;

  expect(reported.at(-1)).toEqual({ fetchedMonths: 2, totalMonths: 2 });
});
