import { UsageError, type ShownSprint } from '@fluxion/core';
import { expect, test } from 'vitest';
import type { SprintRunners } from '../src/program.js';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

const SHOWN: ShownSprint = {
  sprint: { start: '2026-05-04', end: '2026-05-15' },
  current: { since: '2026-05-18', until: '2026-05-31' },
  days: 14,
};
const SPAN = 'Sprint: 2026-05-04 to 2026-05-15, repeating every 14 days\nCurrent sprint: 2026-05-18 to 2026-05-31\n';

const run = (runners: Partial<SprintRunners>, ...args: string[]) => outcomeOf(fakeRunners(runners), args);

test('withNoSprintSetItSaysHowToSetOne', async () => {
  const outcome = await run({ showSprint: () => Promise.resolve(undefined) }, 'sprint');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'No sprint is set. Run fluxion sprint set <start> <end>\n',
  });
});

test('sprintShowsTheSettingAndTheCurrentSprint', async () => {
  const outcome = await run({ showSprint: () => Promise.resolve(SHOWN) }, 'sprint');

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: SPAN });
});

test('showingPassesTheTimeZoneOn', async () => {
  const zones: (string | undefined)[] = [];
  const showSprint = (timeZone?: string) => {
    zones.push(timeZone);
    return Promise.resolve(SHOWN);
  };

  await run({ showSprint }, 'sprint', '--timezone', 'Pacific/Auckland');

  expect(zones).toEqual(['Pacific/Auckland']);
});

test('settingPassesTheDatesAndTimeZoneOnAndShowsTheSprint', async () => {
  const requests: unknown[] = [];
  const setSprint = (start: string, end: string, timeZone?: string) => {
    requests.push({ start, end, timeZone });
    return Promise.resolve(SHOWN);
  };

  const outcome = await run(
    { setSprint },
    'sprint',
    'set',
    '2026-05-04',
    '2026-05-15',
    '--timezone',
    'Pacific/Auckland',
  );

  expect({ outcome, requests }).toEqual({
    outcome: { code: 0, stderr: '', stdout: `Sprint is now set.\n${SPAN}` },
    requests: [{ start: '2026-05-04', end: '2026-05-15', timeZone: 'Pacific/Auckland' }],
  });
});

test('resetSaysTheSprintIsRemoved', async () => {
  const outcome = await run({ resetSprint: () => Promise.resolve() }, 'sprint', 'reset');

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'Sprint is removed.\n' });
});

test('anUnknownTimeZoneIsAUsageError', async () => {
  const outcome = await run({}, 'sprint', '--timezone', 'Mars/Base');

  expect(outcome.code).toBe(1);
});

test('aDamagedSettingIsReported', async () => {
  const message = 'Invalid sprint in /home/settings.json. Fix the file or run fluxion sprint reset';

  const outcome = await run({ showSprint: () => Promise.reject(new UsageError(message)) }, 'sprint');

  expect(outcome).toEqual({ code: 1, stdout: '', stderr: `error: ${message}\n` });
});
