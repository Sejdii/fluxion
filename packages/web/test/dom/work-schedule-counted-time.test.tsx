import type { WorkSchedule } from '@fluxion/insight';
import { within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { openSettings, settingsPanel } from '#test/dom/settings-panel.ts';
import {
  weekdays,
  mounted,
  editing,
  dialog,
  button,
  dayBar,
  countedHours,
  shaded,
  facts,
  topBar,
} from '#test/dom/work-schedule.ts';

const card = (choice: 'during' | 'outside') =>
  dialog().getByRole<HTMLInputElement>('radio', { name: new RegExp(`Count ${choice} my work hours`) });
const hatched = (day: string) =>
  [...dayBar(day).querySelectorAll<HTMLElement>('.week-job')].map((each) => each.style.cssText);
const outsideWeekdays: WorkSchedule = { ...weekdays, outsideHours: true };

test('aScheduleStoredWithoutTheChoiceCountsDuring', async () => {
  await editing();

  expect(card('during').checked).toBe(true);
});

test('countingDuringHatchesNothing', async () => {
  await editing();

  expect(hatched('Monday')).toEqual([]);
});

test('eachCardSaysWhoItIsFor', async () => {
  await editing();

  const cards = dialog().getByRole('group', { name: 'Count time' }).textContent;

  expect(cards).toContain('A team measuring its working time.');
  expect(cards).toContain('A side project done after your job.');
});

test('choosingOutsideInvertsTheShading', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(shaded('Monday')).toEqual(['left: 0%; width: 37.5%;', 'left: 70.8333%; width: 29.1667%;']);
  expect(shaded('Sunday')).toEqual(['left: 0%; width: 100%;']);
});

test('choosingOutsideHatchesTheJobHoursOfWorkDays', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(hatched('Monday')).toEqual(['left: 37.5%; width: 33.3333%;']);
  expect(hatched('Sunday')).toEqual([]);
});

test('choosingOutsideShowsTheCountedHoursOfEachDay', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(countedHours('Monday')).toBe('16h');
  expect(countedHours('Sunday')).toBe('24h');
});

test('whatThisChangesFollowsTheCountedTime', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(facts()).toContain('“1 day” is 16h of counted time');
  expect(facts()).toContain('Non-work days and holidays count in full');
  expect(facts()).toContain('Daily views use all seven days');
});

async function applying(user: Awaited<ReturnType<typeof editing>>, choice: 'during' | 'outside') {
  await user.click(card(choice));
  await user.click(button('Apply'));
}

const storedSchedule = () => JSON.parse(localStorage.getItem('fluxion.workSchedule')!) as unknown;

test('applyingOutsideHoursSaysSoInTheTopBar', async () => {
  const user = await editing();

  await applying(user, 'outside');

  await expect.poll(topBar).toContain('counting outside Mon–Fri 09:00–17:00 (UTC)');
});

test('applyingOutsideHoursRemembersThem', async () => {
  const user = await editing();

  await applying(user, 'outside');

  expect(storedSchedule()).toEqual(outsideWeekdays);
});

test('aRememberedOutsideChoiceComesBack', async () => {
  const user = await mounted(outsideWeekdays);

  await openSettings(user);
  expect(settingsPanel()!.textContent).toContain('counting outside Mon–Fri 09:00–17:00 (UTC)');
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Edit work schedule' }));

  expect(card('outside').checked).toBe(true);
});

test('applyingDuringAgainSaysWorkingTimeInTheTopBar', async () => {
  const user = await editing(outsideWeekdays);

  await applying(user, 'during');

  await expect.poll(topBar).toContain('working time: Mon–Fri 09:00–17:00');
});

test('applyingDuringAgainStoresNoChoice', async () => {
  const user = await editing(outsideWeekdays);

  await applying(user, 'during');

  expect(storedSchedule()).toEqual(weekdays);
});

test('withOutsideHoursTheHandlesStillMoveTheJobHours', async () => {
  const user = await editing(outsideWeekdays);

  dialog().getByRole('slider', { name: 'Monday work end' }).focus();
  await user.keyboard('{ArrowRight}');

  expect(hatched('Monday')).toEqual(['left: 37.5%; width: 35.4167%;']);
  expect(countedHours('Monday')).toBe('15h 30m');
});
