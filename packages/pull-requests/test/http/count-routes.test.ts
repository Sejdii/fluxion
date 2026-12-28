import { hosted } from '@fluxion/insight/testing';
import { expect, test } from 'vitest';
import type { CountQuery } from '#src/domain/index.ts';
import { pullRequestRoutes } from '#src/http/index.ts';
import { fakeDashboard, fakeLocalCache, fakePullRequests } from '#test/domain/use-case-fakes.ts';

function harness() {
  const counts: CountQuery[] = [];
  const pullRequests = fakePullRequests({
    count: (query) => {
      counts.push(query);
      return Promise.resolve({ range: { since: '2026-01-01', until: '2026-02-01' }, count: 7 });
    },
  });
  const routes = pullRequestRoutes({ dashboard: fakeDashboard(), pullRequests, localCache: fakeLocalCache() });
  return { counts, request: hosted(routes) };
}

test('apiPrCountReturnsTheCountAndMapsQueryParameters', async () => {
  const api = harness();

  const response = await api.request('/api/pr/count?repos=a,b&since=2026-01-01&until=2026-02-01');

  expect([response.status, await response.json(), api.counts]).toEqual([
    200,
    { range: { since: '2026-01-01', until: '2026-02-01' }, count: 7 },
    [{ since: '2026-01-01', until: '2026-02-01', repos: ['a', 'b'] }],
  ]);
});

test('apiPrCountPassesTheWorkScheduleToTheUseCase', async () => {
  const api = harness();

  await api.request('/api/pr/count?workDays=mon&workHours=07:00-18:00&timezone=Europe/Warsaw');

  expect(api.counts).toEqual([
    { workSchedule: { days: ['mon'], start: '07:00', end: '18:00', timeZone: 'Europe/Warsaw' } },
  ]);
});

test('apiPrCountPassesATurnedOffWorkScheduleToTheUseCase', async () => {
  const api = harness();

  await api.request('/api/pr/count?workSchedule=off');

  expect(api.counts).toEqual([{ workSchedule: 'off' }]);
});
