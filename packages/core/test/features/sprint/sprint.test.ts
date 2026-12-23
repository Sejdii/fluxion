import { describe, expect, test } from 'vitest';
import {
  InMemorySprintSetting,
  UsageError,
  resetSprint,
  setSprint,
  showSprint,
  sprintOfPeriod,
  type SprintSetting,
} from '../../../src/index.js';

const NOW = new Date('2026-05-20T10:00:00Z');
const SUNDAY_NIGHT = new Date('2026-05-17T23:30:00Z');
const TWO_WEEKS = { start: '2026-05-04', end: '2026-05-15' };
const WEEKS_IN_UTC = { since: '2026-05-04', until: '2026-05-17' };
const WEEKS_IN_AUCKLAND = { since: '2026-05-18', until: '2026-05-31' };

test('withNoSprintSetNoneIsShown', async () => {
  expect(await showSprint(new InMemorySprintSetting(), NOW)).toBeUndefined();
});

test('theSetSprintIsShownWithTheCurrentSprintAndItsLength', async () => {
  const shown = await showSprint(new InMemorySprintSetting(TWO_WEEKS), NOW);

  expect(shown).toEqual({ sprint: TWO_WEEKS, current: WEEKS_IN_AUCKLAND, days: 14 });
});

test('settingASprintStoresItAndShowsTheCurrentSprint', async () => {
  const setting = new InMemorySprintSetting();

  const shown = await setSprint(setting, TWO_WEEKS, NOW);

  expect({ shown, stored: await setting.get() }).toEqual({
    shown: { sprint: TWO_WEEKS, current: WEEKS_IN_AUCKLAND, days: 14 },
    stored: TWO_WEEKS,
  });
});

test('aSprintInTheFutureCanBeGiven', async () => {
  const shown = await setSprint(new InMemorySprintSetting(), { start: '2026-08-03', end: '2026-08-14' }, NOW);

  expect(shown.current).toEqual({ since: '2026-05-11', until: '2026-05-24' });
});

test('aSingleDaySprintIsRoundedUpToAWeek', async () => {
  const shown = await setSprint(new InMemorySprintSetting(), { start: '2026-05-20', end: '2026-05-20' }, NOW);

  expect(shown).toMatchObject({ days: 7, current: { since: '2026-05-20', until: '2026-05-26' } });
});

test('anEndBeforeTheStartIsAUsageErrorAndStoresNothing', async () => {
  const setting = new InMemorySprintSetting();

  await expect(setSprint(setting, { start: '2026-05-15', end: '2026-05-04' }, NOW)).rejects.toThrow(
    new UsageError('The sprint end 2026-05-04 is before its start 2026-05-15'),
  );
  expect(await setting.get()).toBeUndefined();
});

test('anInvalidDateIsAUsageError', async () => {
  await expect(setSprint(new InMemorySprintSetting(), { start: '2026-02-30', end: '2026-03-10' }, NOW)).rejects.toThrow(
    new UsageError('Invalid date "2026-02-30". Use YYYY-MM-DD'),
  );
});

test('theCurrentSprintIsReadInTheGivenTimeZone', async () => {
  const setting = new InMemorySprintSetting(TWO_WEEKS);

  const inUtc = await showSprint(setting, SUNDAY_NIGHT);
  const inAuckland = await showSprint(setting, SUNDAY_NIGHT, 'Pacific/Auckland');

  expect([inUtc?.current, inAuckland?.current]).toEqual([WEEKS_IN_UTC, WEEKS_IN_AUCKLAND]);
});

test('aNewSprintIsShownInTheGivenTimeZone', async () => {
  const shown = await setSprint(new InMemorySprintSetting(), TWO_WEEKS, SUNDAY_NIGHT, 'Pacific/Auckland');

  expect(shown.current).toEqual(WEEKS_IN_AUCKLAND);
});

test('resetRemovesTheSprint', async () => {
  const setting = new InMemorySprintSetting(TWO_WEEKS);

  await resetSprint(setting);

  expect(await setting.get()).toBeUndefined();
});

test('theSprintPeriodUsesTheSetSprint', async () => {
  expect(await sprintOfPeriod(new InMemorySprintSetting(TWO_WEEKS), 'sprint')).toEqual(TWO_WEEKS);
});

describe('aStoredSprintThatIsInvalid', () => {
  const invalid = new UsageError('Invalid sprint in settings.json');
  const damaged: SprintSetting = {
    get: () => Promise.reject(invalid),
    set: () => Promise.resolve(),
    reset: () => Promise.resolve(),
  };

  test('isReportedWhenShowingTheSprint', async () => {
    await expect(showSprint(damaged, NOW)).rejects.toThrow(invalid);
  });

  test('isReportedForTheSprintPeriod', async () => {
    await expect(sprintOfPeriod(damaged, 'sprint')).rejects.toThrow(invalid);
  });

  test('doesNotStopOtherPeriods', async () => {
    expect(await sprintOfPeriod(damaged, 'monthly')).toBeUndefined();
  });
});
