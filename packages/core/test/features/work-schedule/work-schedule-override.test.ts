import { expect, test } from 'vitest';
import { parseWorkSchedule } from '../../../src/index.js';
import { overrideWorkSchedule } from '../../../src/features/work-schedule/override-work-schedule.js';

const atStart = parseWorkSchedule({ timeZone: 'Europe/Warsaw' });
const requested = parseWorkSchedule({ days: 'mon-sun', hours: '22:00-23:00', timeZone: 'UTC' });

test('aRequestWithoutAScheduleUsesTheStartSchedule', () => {
  expect(overrideWorkSchedule(atStart, undefined)).toEqual(atStart);
});

test('theScheduleOfTheRequestWinsOverTheStartSchedule', () => {
  expect(overrideWorkSchedule(atStart, requested)).toEqual(requested);
});

test('aRequestCanTurnTheStartScheduleOff', () => {
  expect(overrideWorkSchedule(atStart, null)).toBeUndefined();
});

test('withoutAStartScheduleARequestWithoutOneHasNone', () => {
  expect(overrideWorkSchedule(undefined, undefined)).toBeUndefined();
});
