import { PortBusyError } from '@fluxion/server';
import { expect, test } from 'vitest';
import type { ServeRequest } from '#src/program.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';
import { outcomeOf } from '#test/run-cli.ts';

interface Outcome {
  code: number;
  stdout: string;
  stderr: string;
  served: ServeRequest[];
}

async function run(args: string[]): Promise<Outcome> {
  const outcome: Outcome = { code: -1, stdout: '', stderr: '', served: [] };
  const dependencies = fakeDependencies({
    serve: (request: ServeRequest) => {
      outcome.served.push(request);
      return Promise.resolve('http://127.0.0.1:4567');
    },
  });
  return Object.assign(outcome, await outcomeOf(dependencies, args));
}

test('plainFluxionStartsTheDashboardAndPrintsItsUrl', async () => {
  const outcome = await run([]);

  expect(outcome).toMatchObject({
    code: 0,
    stdout: 'Fluxion dashboard: http://127.0.0.1:4567\n',
    served: [{ open: true }],
  });
});

test('portFlagPinsTheDashboardPort', async () => {
  const outcome = await run(['--port', '4000']);

  expect(outcome.served).toEqual([{ open: true, port: 4000 }]);
});

test('noOpenFlagSkipsLaunchingTheBrowser', async () => {
  const outcome = await run(['--no-open']);

  expect(outcome.served).toEqual([{ open: false }]);
});

test('reposFlagSelectsTheDashboardRepositories', async () => {
  const outcome = await run(['--repos', 'a,b', 'c']);

  expect(outcome.served).toEqual([{ open: true, repos: ['a', 'b', 'c'] }]);
});

test('invalidPortExitsWith1', async () => {
  const outcome = await run(['--port', '70000']);

  expect(outcome).toMatchObject({
    code: 1,
    stderr: 'error: Invalid port "70000". Use a number from 0 to 65535\n',
    served: [],
  });
});

test('nonNumericPortExitsWith1', async () => {
  const outcome = await run(['--port', 'abc']);

  expect(outcome.code).toBe(1);
});

test('workFlagsSetTheInitialDashboardSchedule', async () => {
  const outcome = await run(['--work-days', 'mon,wed', '--work-hours', '07:00-18:00', '--timezone', 'UTC']);

  expect(outcome.served).toEqual([
    { open: true, workSchedule: { days: ['mon', 'wed'], start: '07:00', end: '18:00', timeZone: 'UTC' } },
  ]);
});

test('invalidWorkFlagsExitWith1BeforeStarting', async () => {
  const outcome = await run(['--work-hours', '18:00-07:00']);

  expect(outcome).toMatchObject({
    code: 1,
    served: [],
    stderr: 'error: Work hours "18:00-07:00" must start before they end\n',
  });
});

test('aBusyPortFailsWithHintsToUseAFreePort', async () => {
  const serve = () => Promise.reject(new PortBusyError(4000, new Error('address in use')));

  const outcome = await outcomeOf(fakeDependencies({ serve }), ['--port', '4000']);

  expect(outcome).toMatchObject({
    code: 2,
    stderr:
      'error: Cannot start the dashboard on port 4000: address in use. The port is busy. Use --port 0 for any free port this time, or run fluxion port default random\n',
  });
});

test('theHolidaysFlagSetsTheInitialDashboardSchedule', async () => {
  const outcome = await run(['--holidays', '2026-12-24', '--timezone', 'UTC']);

  expect(outcome.served).toMatchObject([{ workSchedule: { holidays: ['2026-12-24'] } }]);
});

test('theHolidayCountryFlagSetsTheInitialDashboardSchedule', async () => {
  const outcome = await run(['--holiday-country', 'PL']);

  expect(outcome.served).toMatchObject([{ workSchedule: { holidayCountry: 'PL' } }]);
});

test('theOutsideWorkHoursFlagStartsTheDashboardWithOutsideHours', async () => {
  const outcome = await run(['--outside-work-hours']);

  expect(outcome.served).toMatchObject([
    { workSchedule: { days: ['mon', 'tue', 'wed', 'thu', 'fri'], start: '09:00', end: '17:00', outsideHours: true } },
  ]);
});
