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

const card = (side: 'during' | 'outside') =>
  dialog().getByRole<HTMLInputElement>('radio', { name: new RegExp(`Count ${side} my work hours`) });
const hatched = (day: string) =>
  [...dayBar(day).querySelectorAll<HTMLElement>('.week-job')].map((each) => each.style.cssText);
const outsideWeekdays: WorkSchedule = { ...weekdays, outsideHours: true };

test('aScheduleStoredWithoutTheChoiceCountsDuring', async () => {
  const user = await editing();

  expect(card('during').checked).toBe(true);
  expect(card('outside').checked).toBe(false);
  expect(hatched('Monday')).toEqual([]);
  await user.click(button('Cancel'));
  expect(topBar()).toContain('working time: Mon–Fri 09:00–17:00 (UTC)');
});

test('theCardsSayWhoEachSideIsFor', async () => {
  await editing();

  expect(dialog().getByRole('group', { name: 'Count time' }).textContent).toContain(
    'A team measuring its working time.',
  );
  expect(dialog().getByRole('group', { name: 'Count time' }).textContent).toContain(
    'A side project done after your job.',
  );
});

test('choosingOutsideInvertsTheShadingAndHatchesTheJobHours', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(shaded('Monday')).toEqual(['left: 0%; width: 37.5%;', 'left: 70.8333%; width: 29.1667%;']);
  expect(hatched('Monday')).toEqual(['left: 37.5%; width: 33.3333%;']);
  expect(countedHours('Monday')).toBe('16h');
  expect(shaded('Sunday')).toEqual(['left: 0%; width: 100%;']);
  expect(hatched('Sunday')).toEqual([]);
  expect(countedHours('Sunday')).toBe('24h');
});

test('whatThisChangesFollowsTheCountedSide', async () => {
  const user = await editing();

  await user.click(card('outside'));

  expect(facts()).toContain('“1 day” is 16h of counted time');
  expect(facts()).toContain('Non-work days and holidays count in full');
  expect(facts()).toContain('Daily views use all seven days');
});

test('applyingOutsideHoursShowsAndRemembersThem', async () => {
  const user = await editing();

  await user.click(card('outside'));
  await user.click(button('Apply'));

  await expect.poll(topBar).toContain('counting outside Mon–Fri 09:00–17:00 (UTC)');
  expect(topBar()).not.toContain('working time');
  expect(JSON.parse(localStorage.getItem('fluxion.workSchedule')!)).toEqual(outsideWeekdays);
});

test('aRememberedOutsideChoiceComesBack', async () => {
  const user = await mounted(outsideWeekdays);

  await openSettings(user);
  expect(settingsPanel()!.textContent).toContain('counting outside Mon–Fri 09:00–17:00 (UTC)');
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Edit work schedule' }));

  expect(card('outside').checked).toBe(true);
});

test('choosingDuringAgainStoresNoChoice', async () => {
  const user = await editing(outsideWeekdays);

  await user.click(card('during'));
  await user.click(button('Apply'));

  await expect.poll(topBar).toContain('working time: Mon–Fri 09:00–17:00');
  expect(JSON.parse(localStorage.getItem('fluxion.workSchedule')!)).toEqual(weekdays);
});
