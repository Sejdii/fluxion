import { within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { dayBar, dialog, editing, input, setTime, useSchedule, weekdays } from '#test/dom/work-schedule.ts';

const FIELDS = { start: 'Start', end: 'End' };

const handle = (day: string, edge: 'start' | 'end') => dialog().getByRole('slider', { name: `${day} work ${edge}` });

async function pressOn(user: Awaited<ReturnType<typeof editing>>, slider: HTMLElement, keys: string) {
  slider.focus();
  await user.keyboard(keys);
}

test('eachHandleOfAWorkDaySaysItsTime', async () => {
  await editing();

  expect(handle('Monday', 'start').getAttribute('aria-valuetext')).toBe('09:00');
  expect(handle('Monday', 'end').getAttribute('aria-valuetext')).toBe('17:00');
  expect(handle('Monday', 'end').getAttribute('aria-valuenow')).toBe('1020');
});

test('eachHandleCanBeFocused', async () => {
  await editing();

  expect(handle('Monday', 'start').tabIndex).toBe(0);
});

test('onlyWorkDaysHaveHandles', async () => {
  await editing();

  expect(within(dayBar('Saturday')).queryByRole('slider')).toBeNull();
});

test('thereAreNoHandlesWhileTheScheduleIsOff', async () => {
  const user = await editing();

  await user.click(useSchedule());

  expect(dialog().queryByRole('slider')).toBeNull();
});

test.each([
  ['start', '{ArrowRight}', '09:30'],
  ['start', '{ArrowLeft}', '08:30'],
  ['end', '{ArrowUp}', '17:30'],
  ['end', '{ArrowDown}', '16:30'],
] as const)('theArrowKeysMoveThe"%s"By30MinutesOn"%s"', async (edge, key, time) => {
  const user = await editing();

  await pressOn(user, handle('Monday', edge), key);

  expect(input(FIELDS[edge]).value).toBe(time);
  expect(handle('Friday', edge).getAttribute('aria-valuetext')).toBe(time);
});

test('anArrowKeyKeepsTheTypedMinutes', async () => {
  const user = await editing();
  setTime('Start', '09:07');

  await pressOn(user, handle('Monday', 'start'), '{ArrowRight}');

  expect(input('Start').value).toBe('09:37');
});

test('typedTimesMoveTheHandles', async () => {
  await editing();

  setTime('End', '16:45');

  expect(handle('Monday', 'end').getAttribute('aria-valuetext')).toBe('16:45');
  expect(handle('Monday', 'end').style.left).toBe('69.7917%');
});

test.each([
  { edge: 'start', key: '{ArrowRight}', start: '16:30', end: '17:00', stopped: '16:30' },
  { edge: 'end', key: '{ArrowLeft}', start: '09:00', end: '09:30', stopped: '09:30' },
  { edge: 'start', key: '{ArrowLeft}', start: '00:15', end: '17:00', stopped: '00:00' },
  { edge: 'end', key: '{ArrowRight}', start: '09:00', end: '23:15', stopped: '23:30' },
  { edge: 'end', key: '{ArrowRight}', start: '09:00', end: '23:45', stopped: '23:45' },
] as const)('the"$edge"HandleStopsAtItsLimitOn"$key"From"$start-$end"', async ({ edge, key, start, end, stopped }) => {
  const user = await editing({ ...weekdays, start, end });

  await pressOn(user, handle('Monday', edge), key.repeat(2));

  expect(input(FIELDS[edge]).value).toBe(stopped);
});
