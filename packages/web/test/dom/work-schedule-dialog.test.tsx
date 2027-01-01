import type { WorkSchedule } from '@fluxion/insight';
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { DashboardSource } from '#src/dashboard-state.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { applyButton, dateInput, openSettings, settingsPanel } from '#test/dom/settings-panel.ts';
import { editWorkSchedule, scheduleDialog } from '#test/dom/work-schedule.ts';
import { byGroup } from '#test/fake-source.ts';

const weekdays: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};
const HOLIDAY = '2026-03-09';

async function mounted(stored?: WorkSchedule, places: Partial<DashboardSource> = {}) {
  if (stored) localStorage.setItem('fluxion.workSchedule', JSON.stringify(stored));
  return mountApp({
    dashboard: {
      holidayCountries: async () => [{ code: 'DE', name: 'Germany' }],
      holidayRegions: async () => [{ code: 'DE-BY', name: 'Bayern' }],
      ...places,
      result: byGroup({
        pr: async ({ workSchedule }) =>
          aDashboard({
            metrics: [aDashboardMetric()],
            ...(workSchedule && workSchedule !== 'off' ? { workSchedule } : {}),
          }),
      }),
    },
  });
}

async function editing(stored: WorkSchedule | undefined = weekdays, places: Partial<DashboardSource> = {}) {
  const user = await mounted(stored, places);
  await editWorkSchedule(user);
  return user;
}

const dialog = () => within(scheduleDialog()!);
const button = (name: string) => dialog().getByRole<HTMLButtonElement>('button', { name });
const input = (label: string) => dialog().getByLabelText<HTMLInputElement>(label);
const useSchedule = () => dialog().getByRole<HTMLInputElement>('checkbox', { name: 'Use a work schedule' });
const setTime = (label: string, value: string) => fireEvent.change(input(label), { target: { value } });
const dayBar = (day: string) => dialog().getByRole('group', { name: day });
const countedHours = (day: string) => dayBar(day).querySelector('.week-hours')!.textContent;
const shaded = (day: string) =>
  [...dayBar(day).querySelectorAll<HTMLElement>('.week-counted')].map((each) => each.style.cssText);
const facts = () => dialog().getByRole('region', { name: 'What this changes' }).textContent;
const topBar = () => screen.getByRole('banner').textContent;

test('theSettingsPanelSummarisesTheSchedule', async () => {
  const user = await mounted(weekdays);

  await openSettings(user);

  expect(settingsPanel()!.textContent).toContain('Mon–Fri 09:00–17:00 (UTC)');
  expect(within(settingsPanel()!).queryByLabelText('Start')).toBeNull();
});

test('theSettingsPanelSaysEveryHourCountsWithoutASchedule', async () => {
  const user = await mounted();

  await openSettings(user);

  expect(settingsPanel()!.textContent).toContain('Off: every hour counts');
});

test('openingTheDialogClosesTheSettingsPanel', async () => {
  await editing();

  expect(scheduleDialog()).not.toBeNull();
  expect(settingsPanel()).toBeNull();
});

test('applyReloadsTheDashboardWithTheEditedSchedule', async () => {
  const user = await editing();

  await user.click(button('Saturday'));
  setTime('Start', '08:15');
  setTime('End', '16:45');
  await user.selectOptions(input('Time zone'), 'Europe/Warsaw');
  await user.type(input('Holiday date'), `${HOLIDAY}{Enter}`);
  await dialog().findByRole('option', { name: 'Germany' });
  await user.selectOptions(input('Country'), 'DE');
  await dialog().findByRole('option', { name: 'Bayern' });
  await user.selectOptions(input('Region'), 'DE-BY');
  await user.click(button('Apply'));

  expect(scheduleDialog()).toBeNull();
  await expect
    .poll(topBar)
    .toContain(`Mon–Sat 08:15–16:45 (Europe/Warsaw), public holidays DE-BY, holidays ${HOLIDAY}`);
});

test('switchingTheScheduleOnAndApplyingShowsWorkingTime', async () => {
  const user = await mounted();
  await editWorkSchedule(user);

  await user.click(useSchedule());
  await user.click(button('Apply'));

  await expect.poll(topBar).toContain('working time: Mon–Fri 09:00–17:00');
});

test('switchingTheScheduleOffAndApplyingCountsEveryHour', async () => {
  const user = await editing();

  await user.click(useSchedule());
  await user.click(button('Apply'));

  await expect.poll(topBar).not.toContain('working time');
});

const discards: [string, (user: Awaited<ReturnType<typeof editing>>) => Promise<void>][] = [
  ['cancel', (user) => user.click(button('Cancel'))],
  ['escape', (user) => user.keyboard('{Escape}')],
  ['aBackdropClick', (user) => user.click(screen.getByTestId('scrim'))],
  ['theCloseButton', (user) => user.click(button('Close'))],
];

test.each(discards)('%sDiscardsTheChanges', async (_, discard) => {
  const user = await editing();
  await user.click(button('Saturday'));

  await discard(user);

  expect(scheduleDialog()).toBeNull();
  expect(topBar()).toContain('Mon–Fri 09:00–17:00');
  await editWorkSchedule(user);
  expect(button('Saturday').getAttribute('aria-pressed')).toBe('false');
});

test('eachDayToggleSaysWhetherItIsAWorkDay', async () => {
  await editing();

  expect(button('Monday').getAttribute('aria-pressed')).toBe('true');
  expect(button('Sunday').getAttribute('aria-pressed')).toBe('false');
});

test('theWeekShadesTheWorkingHoursOfEachWorkDay', async () => {
  await editing();

  expect(countedHours('Monday')).toBe('8h');
  expect(shaded('Monday')).toEqual(['left: 37.5%; width: 33.3333%;']);
  expect(countedHours('Sunday')).toBe('0h');
  expect(shaded('Sunday')).toEqual([]);
});

test('theWeekFollowsEveryEdit', async () => {
  const user = await editing();

  await user.click(button('Sunday'));
  setTime('End', '16:30');

  expect(countedHours('Sunday')).toBe('7h 30m');
});

test('withTheScheduleOffTheWeekCountsEveryHour', async () => {
  const user = await editing();

  await user.click(useSchedule());

  expect(countedHours('Sunday')).toBe('24h');
});

test('whatThisChangesDescribesTheSchedule', async () => {
  await editing();

  expect(facts()).toContain('“1 day” is 8h of counted time');
  expect(facts()).toContain('Non-work days and holidays count no time');
  expect(facts()).toContain(
    'the weekly and calendar heatmaps and the weekday breakdown use your work days only, without holidays',
  );
});

test('whatThisChangesFollowsTheHours', async () => {
  await editing();

  setTime('Start', '11:00');

  expect(facts()).toContain('“1 day” is 6h of counted time');
});

test('countedHoursAreExactToTheMinute', async () => {
  await editing();

  setTime('End', '09:02');

  expect(countedHours('Monday')).toBe('2m');
  expect(facts()).toContain('“1 day” is 2m of counted time');
});

test('whatThisChangesSaysNothingAboutADayWhileTheHoursAreInvalid', async () => {
  await editing();

  setTime('Start', '18:00');

  expect(facts()).not.toContain('“1 day”');
});

test('applyingTheDialogKeepsUnappliedSettings', async () => {
  const user = await mounted(weekdays);
  await openSettings(user);
  fireEvent.change(dateInput('From'), { target: { value: '2025-02-01' } });
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Edit work schedule' }));

  await user.click(button('Saturday'));
  await user.click(button('Apply'));
  await expect.poll(topBar).toContain('Mon–Sat');
  await openSettings(user);

  expect(dateInput('From').value).toBe('2025-02-01');
  await user.click(applyButton());
  await expect.poll(topBar).toContain('Mon–Sat');
});

test('withTheScheduleOffOneDayIsTwentyFourHours', async () => {
  const user = await editing();

  await user.click(useSchedule());

  expect(facts()).toContain('“1 day” is 24h');
});

test('applyIsDisabledWithAReasonWhenNoDayIsChosen', async () => {
  const user = await editing({ ...weekdays, days: ['mon'] });

  await user.click(button('Monday'));

  expect(button('Apply').disabled).toBe(true);
  expect(dialog().getByText('Choose at least one work day.')).toBeDefined();
});

test.each(['17:00', '18:00', ''])('applyIsDisabledWithAReasonWhenTheStartIs"%s"', async (start) => {
  await editing();

  setTime('Start', start);

  expect(button('Apply').disabled).toBe(true);
  expect(dialog().getByText('The start must be before the end.')).toBeDefined();
});

test('theControlsAreDisabledWhileTheScheduleIsOff', async () => {
  const user = await editing({ ...weekdays, holidays: [HOLIDAY] });

  await user.click(useSchedule());

  const controls = [
    button('Monday'),
    input('Start'),
    input('End'),
    input('Time zone'),
    input('Country'),
    input('Holiday date'),
    button(`Remove holiday ${HOLIDAY}`),
  ];
  expect(controls.filter((control) => !control.matches(':disabled'))).toEqual([]);
  expect(button('Apply').disabled).toBe(false);
});

test('aHolidayRemovedInTheDialogLeavesTheScheduleLine', async () => {
  const user = await editing({ ...weekdays, holidays: [HOLIDAY] });

  await user.click(button(`Remove holiday ${HOLIDAY}`));
  await user.click(button('Apply'));

  await expect.poll(topBar).not.toContain('holidays');
});

test('thereIsNoRegionWithoutACountry', async () => {
  await editing();

  expect(dialog().queryByLabelText('Region')).toBeNull();
});

test('aCountryTheListDoesNotHaveStaysSelected', async () => {
  await editing({ ...weekdays, holidayCountry: 'XX-YY' });

  expect(input('Country').value).toBe('XX');
  expect(input('Region').value).toBe('XX-YY');
});

test('theDialogSaysWhyTheCountryListIsMissing', async () => {
  await editing(weekdays, { holidayCountries: () => Promise.reject(new Error('offline')) });

  expect((await dialog().findByRole('alert')).textContent).toBe('offline');
});
