import { DataError } from '../packages/core/src/index.js';
import { expect, test } from './fixtures.js';
import { openDashboard, openSettings, recentPullRequests } from './pull-requests.js';
import type { Page } from '@playwright/test';

const RATE_LIMIT_REASON = 'GitHub rate limit is too low to fetch the next page (3 remaining). It resets at 2026-03-20T11:00:00Z';
const RATE_LIMIT_MESSAGE = `acme/app: ${RATE_LIMIT_REASON}`;
const LONG_RANGE_START = '2024-01-01';
const DAY_HINT = 'Day needs a range of 12 months or less';

function period(page: Page, name: string) {
  return page.getByRole('group', { name: 'Period' }).getByRole('button', { name });
}

test('rateLimitOnFirstLoadShowsTheMessageWithTheResetTime', async ({ page, data }) => {
  data.failWith(new DataError(RATE_LIMIT_REASON));

  await page.goto('/');

  await expect(page.getByRole('alert')).toHaveText(RATE_LIMIT_MESSAGE);
  await openSettings(page);
  await expect(page.getByLabel('From')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
});

test('rateLimitAfterRefreshShowsOnlyTheErrorWithRetryAndEnabledControls', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  data.failWith(new DataError(RATE_LIMIT_REASON));

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByRole('alert')).toHaveText(RATE_LIMIT_MESSAGE);
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(period(page, 'Month')).toBeEnabled();
});

test('emptyRangeShowsNoChart', async ({ page, data }) => {
  await data.setPullRequests([]);

  await openDashboard(page);

  await expect(page.getByText('No merged PRs in this range')).toBeVisible();
  await expect(page.locator('.chart')).toHaveCount(0);
});

test('defaultsAreMonthlyAndTheFirstMetric', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(period(page, 'Month')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('option', { selected: true })).toHaveText(/Review waiting time/);
});

test('changingThePeriodDoesNotFetchFromTheSourceAgain', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const fetchesAfterLoad = data.fetches();

  await period(page, 'Week').click();
  await expect(period(page, 'Week')).toHaveAttribute('aria-pressed', 'true');

  expect(data.fetches()).toBe(fetchesAfterLoad);
});

test('dayPeriodIsDisabledWithAHintOverTwelveMonths', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await openSettings(page);

  await page.getByLabel('From').fill(LONG_RANGE_START);

  await expect(period(page, 'Day')).toBeDisabled();
  await expect(page.getByText(DAY_HINT)).toBeVisible();
});

test('applyingALongRangeFallsBackFromDayToWeek', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await period(page, 'Day').click();
  await expect(period(page, 'Day')).toHaveAttribute('aria-pressed', 'true');
  await openSettings(page);

  await page.getByLabel('From').fill(LONG_RANGE_START);
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(period(page, 'Week')).toHaveAttribute('aria-pressed', 'true');
});

test('rangeChangesNeedApplyBeforeFetching', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const fetchesAfterLoad = data.fetches();
  await openSettings(page);

  await page.getByLabel('From').fill(LONG_RANGE_START);

  await expect(page.getByRole('button', { name: 'Apply' })).toBeEnabled();
  expect(data.fetches()).toBe(fetchesAfterLoad);
});

test('refreshFetchesFreshDataFromTheSource', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const fetchesAfterLoad = data.fetches();

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect.poll(() => data.fetches()).toBeGreaterThan(fetchesAfterLoad);
});

test('repositoryTogglesStartCheckedAndApplyNeedsAtLeastOne', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await openSettings(page);
  const toggle = page.getByRole('checkbox', { name: 'acme/app' });
  await expect(toggle).toBeChecked();

  await toggle.uncheck();

  await expect(page.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

async function firstYearOfTheRange(page: Page): Promise<string> {
  await openSettings(page);
  return (await page.getByLabel('From').inputValue()).slice(0, 4);
}

test('enteringYearSnapsTheRangeToWholeYearsAndAppliesImmediately', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const firstYear = await firstYearOfTheRange(page);

  const request = page.waitForRequest((candidate) => candidate.url().includes(`since=${firstYear}-01-01`) && candidate.url().includes('period=yearly'));
  await period(page, 'Year').click();
  await request;

  await expect(period(page, 'Year')).toHaveAttribute('aria-pressed', 'true');
  await openSettings(page);
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue(firstYear);
  await expect(page.getByRole('combobox', { name: 'To' })).toHaveValue(`${new Date().getUTCFullYear()}`);
});

test('yearPickerApplyIsDisabledUntilTheYearsChange', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await period(page, 'Year').click();
  await openSettings(page);
  const apply = page.getByRole('button', { name: 'Apply' });
  await expect(apply).toBeDisabled();

  await page.getByRole('combobox', { name: 'From' }).selectOption('2020');

  await expect(apply).toBeEnabled();
});

test('yearPickerApplyIsDisabledWhenFromIsAfterTo', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await period(page, 'Year').click();
  await openSettings(page);

  await page.getByRole('combobox', { name: 'To' }).selectOption('2019');

  await expect(page.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

test('enteringYearDiscardsUnappliedDateEditsAndShowsTheSnappedYears', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const firstYear = await firstYearOfTheRange(page);
  await page.getByLabel('From').fill('2020-05-05');

  await period(page, 'Year').click();
  await openSettings(page);

  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue(firstYear);
  await expect(page.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

test('leavingYearKeepsTheRangeAndBringsBackTheDateInputs', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const firstYear = await firstYearOfTheRange(page);
  await period(page, 'Year').click();

  await period(page, 'Month').click();
  await openSettings(page);

  await expect(page.getByLabel('From')).toHaveValue(`${firstYear}-01-01`);
  await expect(page.locator('input[type="date"]').nth(1)).toHaveValue(new Date().toISOString().slice(0, 10));
});

test('turningTheComparisonOffSaysSoAndSurvivesAReload', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const reason = page.getByRole('button', { name: 'No comparison: the comparison is turned off in Settings.' });
  await expect(reason).toHaveCount(0);
  await openSettings(page);

  await page.getByRole('radio', { name: 'Never' }).check();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(reason.first()).toBeVisible();
  await page.reload();
  await expect(reason.first()).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole('radio', { name: 'Never' })).toBeChecked();
});

test('openingTheDashboardRemembersNoComparisonChoice', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);
  await openSettings(page);

  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('workScheduleSettingsApplyAndSurviveAReload', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await expect(page.getByText(/working time:/)).toHaveCount(0);
  await openSettings(page);

  await page.getByRole('checkbox', { name: 'Measure in working time' }).check();
  await page.getByLabel('Start').fill('08:00');
  await page.getByRole('checkbox', { name: 'Sat' }).check();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/working time: Mon–Sat 08:00–17:00/)).toBeVisible();
  await openSettings(page);
  await expect(page.getByRole('checkbox', { name: 'Measure in working time' })).toBeChecked();
});

test('applyClosesTheSettingsPanel', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await openSettings(page);

  await page.getByLabel('From').fill(LONG_RANGE_START);
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByRole('region', { name: 'Settings' })).toHaveCount(0);
});

test('escapeClosesTheSettingsPanel', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await openSettings(page);

  await page.getByLabel('From').press('Escape');

  await expect(page.getByRole('region', { name: 'Settings' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveAttribute('aria-expanded', 'false');
});
