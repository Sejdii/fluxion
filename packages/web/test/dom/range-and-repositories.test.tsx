import { fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { fixToday } from '#test/dom/fixed-today.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import {
  applyButton,
  dateInput,
  openSettings,
  periodButton,
  settingsButton,
  settingsPanel,
} from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

fixToday('2026-05-20T15:00:00Z');

const LONG_RANGE_START = '2024-01-01';

async function openedSettings() {
  const asked: GroupQuery[] = [];
  const user = await mountApp({
    dashboard: {
      result: byGroup({
        pr: async (query) => {
          asked.push(query);
          return aDashboard({ period: query.period, metrics: [aDashboardMetric()] });
        },
      }),
    },
  });
  await openSettings(user);
  return { user, asked };
}

async function switchPeriod(user: Awaited<ReturnType<typeof mountApp>>, name: string) {
  await user.click(periodButton(name));
  await screen.findAllByRole('option', { name: /^reviewWaitingTime/ });
  await openSettings(user);
}

async function reopenedOnYear() {
  const context = await openedSettings();
  await switchPeriod(context.user, 'Year');
  return context;
}

const yearSelect = (label: 'From' | 'To') =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: new RegExp(`^${label}`) });

const changeFrom = (date: string) => fireEvent.change(dateInput('From'), { target: { value: date } });

test('dayPeriodIsDisabledWithAHintOverTwelveMonths', async () => {
  await openedSettings();

  changeFrom(LONG_RANGE_START);

  expect(periodButton('Day').disabled).toBe(true);
  expect(screen.getByText('Day needs a range of 12 months or less')).toBeDefined();
});

test('applyingALongRangeFallsBackFromDayToWeek', async () => {
  const { user } = await openedSettings();
  await switchPeriod(user, 'Day');
  changeFrom(LONG_RANGE_START);

  await user.click(applyButton());

  await screen.findAllByRole('option', { name: /^reviewWaitingTime/ });
  expect(periodButton('Week').getAttribute('aria-pressed')).toBe('true');
});

test('rangeChangesNeedApplyBeforeFetching', async () => {
  const { asked } = await openedSettings();
  const before = asked.length;

  changeFrom(LONG_RANGE_START);

  expect(applyButton().disabled).toBe(false);
  expect(asked).toHaveLength(before);
});

test('repositoryTogglesStartCheckedAndApplyNeedsAtLeastOne', async () => {
  const { user } = await openedSettings();
  const toggle = screen.getByRole<HTMLInputElement>('checkbox', { name: 'acme/app' });
  const startedChecked = toggle.checked;

  await user.click(toggle);

  expect(startedChecked).toBe(true);
  expect(applyButton().disabled).toBe(true);
});

test('enteringYearSnapsTheRangeToWholeYearsAndAppliesImmediately', async () => {
  const { asked } = await reopenedOnYear();

  expect(asked.at(-1)).toMatchObject({ since: '2025-01-01', until: '2026-05-20', period: 'yearly' });
  expect(periodButton('Year').getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector('input[type="date"]')).toBeNull();
  expect([yearSelect('From').value, yearSelect('To').value]).toEqual(['2025', '2026']);
});

test('yearPickerApplyIsDisabledUntilTheYearsChange', async () => {
  const { user } = await reopenedOnYear();
  const before = applyButton().disabled;

  await user.selectOptions(yearSelect('From'), '2020');

  expect(before).toBe(true);
  expect(applyButton().disabled).toBe(false);
});

test('yearPickerApplyIsDisabledWhenFromIsAfterTo', async () => {
  const { user } = await reopenedOnYear();

  await user.selectOptions(yearSelect('To'), '2019');

  expect(applyButton().disabled).toBe(true);
});

test('enteringYearDiscardsUnappliedDateEditsAndShowsTheSnappedYears', async () => {
  const { user } = await openedSettings();
  changeFrom('2020-05-05');

  await switchPeriod(user, 'Year');

  expect(yearSelect('From').value).toBe('2025');
  expect(applyButton().disabled).toBe(true);
});

test('leavingYearKeepsTheRangeAndBringsBackTheDateInputs', async () => {
  const { user } = await reopenedOnYear();

  await switchPeriod(user, 'Month');

  expect([dateInput('From').value, dateInput('To').value]).toEqual(['2025-01-01', '2026-05-20']);
});

test('applyClosesTheSettingsPanel', async () => {
  const { user } = await openedSettings();
  changeFrom(LONG_RANGE_START);

  await user.click(applyButton());

  expect(settingsPanel()).toBeNull();
});

test('escapeClosesTheSettingsPanel', async () => {
  const { user } = await openedSettings();
  await user.click(dateInput('From'));

  await user.keyboard('{Escape}');

  expect(settingsPanel()).toBeNull();
  expect(settingsButton().getAttribute('aria-expanded')).toBe('false');
});
