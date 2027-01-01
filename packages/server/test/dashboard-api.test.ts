import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { expect, test } from 'vitest';
import { DataError, UsageError, type DashboardQuery } from '@fluxion/insight';
import type { Dashboard } from '@fluxion/pull-requests';
import type { RepositoryOption } from '@fluxion/workspace';
import { createDashboardServer } from '#src/index.ts';

const dashboard: Dashboard = {
  period: 'monthly',
  range: { since: '2026-02-01', until: '2026-03-20' },
  n: 0,
  fetchedAt: '2026-03-20T10:00:00.000Z',
  lowSampleThreshold: 5,
  dayPeriodMaxMonths: 12,
  dayHours: 24,
  repositories: [],
  metrics: [],
};

const options: RepositoryOption[] = [{ path: 'app', name: 'acme/app', host: 'github.com' }];

interface Harness {
  queries: DashboardQuery[];
  refreshes: number;
  request(path: string): Promise<Response>;
  start(path: string): Promise<Response>;
}

function harness(
  query: (query: DashboardQuery) => Promise<Dashboard> = () => Promise.resolve(dashboard),
  staticRoot = '/srv/web',
): Harness {
  const state = { queries: [] as DashboardQuery[], refreshes: 0 };
  const useCase = fakeDependencies({
    dashboard: {
      read: (_group, request) => {
        state.queries.push(request);
        return query(request);
      },
      refresh: () => {
        state.refreshes += 1;
        return Promise.resolve();
      },
      repositories: () => Promise.resolve(options),
      groups: () => Promise.resolve([]),
      timeZone: 'Europe/Warsaw',
    },
  });
  const app = createDashboardServer(useCase, { staticRoot });
  return Object.assign(state, {
    request: (path: string) => app.request(path),
    start: (path: string) => app.request(path, { method: 'POST' }),
  });
}

test('apiPrReturnsTheDashboardAsJson', async () => {
  const api = harness();

  const response = await api.start('/api/pr/jobs?period=monthly');

  expect([response.status, await response.json()]).toEqual([200, dashboard]);
});

test('apiPrMapsQueryParametersToTheUseCaseRequest', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?repos=a,%20b&since=2026-01-01&until=2026-02-01&period=weekly');

  expect(api.queries).toEqual([{ period: 'weekly', since: '2026-01-01', until: '2026-02-01', repos: ['a', 'b'] }]);
});

test('apiPrOmitsParametersThatWereNotGiven', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&repos=');

  expect(api.queries).toEqual([{ period: 'monthly' }]);
});

test('apiPrParsesTheWorkScheduleParametersWithDefaults', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&workDays=mon,wed&workHours=07:00-18:00&timezone=UTC');
  await api.start('/api/pr/jobs?period=monthly&timezone=Europe/Warsaw');

  expect(api.queries[0]?.workSchedule).toEqual({ days: ['mon', 'wed'], start: '07:00', end: '18:00', timeZone: 'UTC' });
  expect(api.queries[1]?.workSchedule).toEqual({
    days: ['mon', 'tue', 'wed', 'thu', 'fri'],
    start: '09:00',
    end: '17:00',
    timeZone: 'Europe/Warsaw',
  });
});

test('apiPrOutsideWorkHoursAloneAsksForTheDefaultScheduleCountedOutside', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&outsideWorkHours=true');

  expect(api.queries[0]?.workSchedule).toMatchObject({
    days: ['mon', 'tue', 'wed', 'thu', 'fri'],
    start: '09:00',
    end: '17:00',
    outsideHours: true,
  });
});

test('apiPrOutsideWorkHoursFalseAloneAsksForTheDefaultScheduleCountedDuring', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&outsideWorkHours=false');

  expect(api.queries[0]?.workSchedule).toMatchObject({ start: '09:00', end: '17:00' });
  expect(api.queries[0]?.workSchedule).not.toHaveProperty('outsideHours');
});

test('apiPrAnUnknownOutsideWorkHoursValueIsABadRequest', async () => {
  const api = harness();

  const response = await api.start('/api/pr/jobs?period=monthly&outsideWorkHours=yes');

  expect(response.status).toBe(400);
  expect(api.queries).toEqual([]);
});

test('apiPrWorkScheduleOffAsksForNoSchedule', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&workSchedule=off');

  expect(api.queries[0]?.workSchedule).toBe('off');
});

test('apiPrWorkScheduleOffSwitchesOutsideHoursOff', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&outsideWorkHours=true&workSchedule=off');

  expect(api.queries[0]?.workSchedule).toBe('off');
});

test('apiPrInvalidWorkScheduleIsABadRequestWithoutQuerying', async () => {
  const api = harness();

  const response = await api.start('/api/pr/jobs?period=monthly&workHours=18:00-07:00');

  expect([response.status, await response.json(), api.queries]).toEqual([
    400,
    { error: 'Work hours "18:00-07:00" must start before they end' },
    [],
  ]);
});

test.each([
  ['workDays=funday', 'Unknown weekday "funday". Use mon, tue, wed, thu, fri, sat, sun'],
  ['timezone=Mars/Base', 'Unknown time zone "Mars/Base". Use an IANA name such as Europe/Warsaw'],
])('apiPrInvalidWorkScheduleParameter%#IsABadRequest', async (parameter, message) => {
  const api = harness();

  const response = await api.start(`/api/pr/jobs?period=monthly&${parameter}`);

  expect([response.status, await response.json()]).toEqual([400, { error: message }]);
});

test('apiPrWithoutWorkScheduleParametersLeavesItOut', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly');

  expect('workSchedule' in (api.queries[0] ?? {})).toBe(false);
});

test('apiPrWithoutPeriodIsABadRequest', async () => {
  const api = harness();

  const response = await api.start('/api/pr/jobs');

  expect([response.status, await response.json()]).toEqual([400, { error: 'Missing query parameter "period"' }]);
});

test('apiPrUsageErrorFromTheUseCaseIsABadRequest', async () => {
  const api = harness(() => Promise.reject(new UsageError('Invalid date "x". Use YYYY-MM-DD')));

  const response = await api.start('/api/pr/jobs?period=monthly&since=x');

  expect([response.status, await response.json()]).toEqual([400, { error: 'Invalid date "x". Use YYYY-MM-DD' }]);
});

test('apiPrRateLimitFailureReturnsTheDataErrorWithTheResetTime', async () => {
  const message =
    'acme/app: GitHub rate limit is too low to fetch the next page (3 remaining). It resets at 2026-03-20T11:00:00Z';
  const api = harness(() => Promise.reject(new DataError(message)));

  const response = await api.start('/api/pr/jobs?period=monthly');

  expect([response.status, await response.json()]).toEqual([502, { error: message }]);
});

test('apiPrUnexpectedFailureIsAnInternalError', async () => {
  const api = harness(() => Promise.reject(new Error('secret detail')));

  const response = await api.start('/api/pr/jobs?period=monthly');

  expect([response.status, await response.json()]).toEqual([500, { error: 'Internal error' }]);
});

test('apiPrRefreshClearsTheServerCacheBeforeQuerying', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&refresh=true');

  expect(api.refreshes).toBe(1);
});

test('apiPrWithoutRefreshKeepsTheServerCache', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly');

  expect(api.refreshes).toBe(0);
});

test('apiRepositoriesListsTheStartingSelection', async () => {
  const api = harness();

  const response = await api.request('/api/repositories');

  expect([response.status, await response.json()]).toEqual([200, { repositories: options }]);
});

test('rootServesTheStaticPageFromTheAbsoluteRoot', async () => {
  const root = mkdtempSync(join(tmpdir(), 'fluxion-static-'));
  writeFileSync(join(root, 'index.html'), '<h1>Fluxion</h1>');
  const api = harness(undefined, root);

  const response = await api.request('/');

  expect([response.status, await response.text()]).toEqual([200, '<h1>Fluxion</h1>']);
});

test('relativeStaticRootIsRejected', () => {
  expect(() => harness(undefined, 'packages/web/dist')).toThrow('Static root must be an absolute path');
});

test.each(['compare=never', 'compare=sometimes', 'compare=', 'largeLoadThreshold=1500', 'largeLoadThreshold=0'])(
  'apiPrIgnoresTheFormerComparisonParameter %s',
  async (parameter) => {
    const api = harness();

    const response = await api.start(`/api/pr/jobs?period=monthly&${parameter}`);

    expect([response.status, api.queries]).toEqual([200, [{ period: 'monthly' }]]);
  },
);

test('apiCalendarReturnsTheTimeZoneOfTheServerSchedule', async () => {
  const api = harness();

  const response = await api.request('/api/calendar');

  expect([response.status, await response.json()]).toEqual([200, { timeZone: 'Europe/Warsaw' }]);
});

test('apiPrParsesTheHolidaysParameter', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&holidays=2026-12-24,2027-05-02&timezone=UTC');

  expect(api.queries[0]?.workSchedule).toMatchObject({ holidays: ['2026-12-24', '2027-05-02'] });
});

test('apiPrParsesTheHolidayCountryParameter', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&holidayCountry=DE-BY&timezone=UTC');

  expect(api.queries[0]?.workSchedule).toMatchObject({ holidayCountry: 'DE-BY' });
});

test('apiPrWorkScheduleOffSwitchesHolidaysOff', async () => {
  const api = harness();

  await api.start('/api/pr/jobs?period=monthly&holidays=2026-12-24&workSchedule=off');

  expect(api.queries[0]?.workSchedule).toBe('off');
});

test('apiPrAMalformedHolidayIsABadRequest', async () => {
  const api = harness();

  const response = await api.start('/api/pr/jobs?period=monthly&holidays=soon');

  expect([response.status, await response.json()]).toEqual([400, { error: 'Invalid date "soon". Use YYYY-MM-DD' }]);
});
