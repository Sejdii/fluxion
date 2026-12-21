import { UsageError, type SprintSetting } from '@fluxion/core';
import { describe, expect, test } from 'vitest';
import { TWO_WEEKS, world } from './sprint-world.js';

test('theCurrentSprintIsReadInTheGivenTimeZone', async () => {
  const sundayNight = new Date('2026-05-17T23:30:00Z');

  const inUtc = await world(TWO_WEEKS, sundayNight).run('sprint');
  const inAuckland = await world(TWO_WEEKS, sundayNight).run('sprint', '--timezone', 'Pacific/Auckland');

  expect([inUtc.stdout, inAuckland.stdout]).toEqual([
    'Sprint: 2026-05-04 to 2026-05-15, repeating every 14 days\nCurrent sprint: 2026-05-04 to 2026-05-17\n',
    'Sprint: 2026-05-04 to 2026-05-15, repeating every 14 days\nCurrent sprint: 2026-05-18 to 2026-05-31\n',
  ]);
});

test('settingASprintShowsTheCurrentSprintInTheGivenTimeZone', async () => {
  const outcome = await world(undefined, new Date('2026-05-17T23:30:00Z')).run(
    'sprint',
    'set',
    '2026-05-04',
    '2026-05-15',
    '--timezone',
    'Pacific/Auckland',
  );

  expect(outcome.stdout).toContain('Current sprint: 2026-05-18 to 2026-05-31');
});

test('anUnknownTimeZoneIsAUsageError', async () => {
  const outcome = await world(TWO_WEEKS).run('sprint', '--timezone', 'Mars/Base');

  expect(outcome.code).toBe(1);
});

describe('aStoredSprintThatIsInvalid', () => {
  const damaged: SprintSetting = {
    get: () =>
      Promise.reject(new UsageError('Invalid sprint in /home/settings.json. Fix the file or run fluxion sprint reset')),
    set: () => Promise.resolve(),
    reset: () => Promise.resolve(),
  };
  const expected = {
    code: 1,
    stdout: '',
    stderr: 'error: Invalid sprint in /home/settings.json. Fix the file or run fluxion sprint reset\n',
  };

  test('isReportedWithTheFileAndAWayToFixItWhenShowingTheSprint', async () => {
    expect(await world(damaged).run('sprint')).toEqual(expected);
  });

  test('isReportedWithTheFileAndAWayToFixItWhenQueryingPerSprint', async () => {
    expect(await world(damaged).run('pr', 'commentedPrs', 'share', 'sprint')).toEqual(expected);
  });

  test('doesNotStopQueriesForOtherPeriods', async () => {
    expect((await world(damaged).run('pr', 'commentedPrs', 'share', 'monthly')).code).toBe(0);
  });
});
