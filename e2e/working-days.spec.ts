import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';
import { HOUR_MS, openDashboard, openSettings, waitingPullRequests } from '#e2e/pull-requests.ts';

const DAY_MS = 24 * HOUR_MS;
const WORKING_DAY_HOURS = 8;
const EVERY_DAY_NINE_TO_FIVE = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};
const SPREAD_WAITS = [2, 6, 40, 48, 100];

function readyAtNineOnTheFirstOf(monthsAgo: number): number {
  const today = new Date();
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, 1, 9);
}

function mergedAfterWorkingHours(readyAt: number, hours: number): number {
  const days = Math.floor(hours / WORKING_DAY_HOURS);
  return readyAt + days * DAY_MS + (hours - days * WORKING_DAY_HOURS) * HOUR_MS;
}

function pullRequestWaiting(number: number, monthsAgo: number, workingHours: number): PullRequestActivity {
  const readyAt = readyAtNineOnTheFirstOf(monthsAgo);
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(readyAt).toISOString(),
    state: 'merged',
    mergedAt: new Date(mergedAfterWorkingHours(readyAt, workingHours)).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function lastMonthWaiting(workingHours: number[]): PullRequestActivity[] {
  return workingHours.map((hours, index) => pullRequestWaiting(index + 1, 1, hours));
}

function monthlyWaiting(workingHoursOldestFirst: number[]): PullRequestActivity[] {
  return workingHoursOldestFirst.flatMap((hours, month) =>
    Array.from({ length: 5 }, (_, index) =>
      pullRequestWaiting(month * 10 + index + 1, workingHoursOldestFirst.length - month, hours),
    ),
  );
}

async function openWithEveryDayNineToFive(page: Page): Promise<void> {
  await page.addInitScript((schedule) => {
    localStorage.setItem('fluxion.workSchedule', JSON.stringify(schedule));
  }, EVERY_DAY_NINE_TO_FIVE);
  await openDashboard(page);
  await expect(page.getByText(/working time:/)).toBeVisible();
}

function hero(page: Page) {
  return page.locator('.hero');
}

function stat(page: Page, label: string) {
  return page.getByRole('group', { name: label });
}

function distribution(page: Page) {
  return page.getByRole('figure', { name: 'Distribution of review waiting time' });
}

async function lastMonthBand(page: Page) {
  const bands = page.locator('.chart svg rect[fill="transparent"]');
  return bands.nth((await bands.count()) - 2);
}

test('withAWorkScheduleTheHeroShowsTheRangeInWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));

  await openWithEveryDayNineToFive(page);

  await expect(hero(page).locator('.range-value')).toHaveText('5.0d');
});

test('withAWorkScheduleTheStripShowsTheP90InWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));

  await openWithEveryDayNineToFive(page);

  await expect(stat(page, 'p90')).toHaveText('p9012.5d');
});

test('withAWorkScheduleADurationBelowTwoWorkingDaysStaysInHours', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting([2, 6, 12, 40, 48]));

  await openWithEveryDayNineToFive(page);

  await expect(hero(page).locator('.range-value')).toHaveText('12h');
});

test('withAWorkScheduleTheDataTableShowsWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));
  await openWithEveryDayNineToFive(page);

  await page.getByRole('button', { name: 'View data' }).click();

  const lastMonthRow = page.getByRole('table').getByRole('row').nth(-2);
  await expect(lastMonthRow.getByRole('cell')).toHaveText([/^\d{4}-\d{2}$/, '5', '5.0d', '12.5d']);
});

test('withAWorkScheduleTheChartTooltipShowsWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));
  await openWithEveryDayNineToFive(page);

  await (await lastMonthBand(page)).hover();

  await expect(page.getByRole('tooltip')).toContainText('Median 5.0d');
});

test('withAWorkScheduleTheYAxisStepsInWholeWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));

  await openWithEveryDayNineToFive(page);

  await expect(page.locator('.chart .axis.y')).toHaveText(['0', '2d', '4d', '6d']);
});

test('withAWorkScheduleTheTrendEndsInTheHeroShowWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(monthlyWaiting([20, 20, 20, 40, 40, 40]));

  await openWithEveryDayNineToFive(page);

  await expect(hero(page).locator('.from-to')).toHaveText(/2\.5d → .*5\.0d$/);
});

test('withAWorkScheduleTheDistributionIsBinnedInWorkingDays', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));

  await openWithEveryDayNineToFive(page);

  await expect(distribution(page).locator('.axis.x')).toHaveText(['<1h', '1–4h', '4h–1d', '1–2d', '2–5d', '>5d']);
  await expect(distribution(page).locator('.bin-count')).toHaveText(['0', '1', '1', '0', '0', '3']);
});

test('withoutAWorkScheduleADurationBelowFortyEightHoursStaysInHours', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_WAITS));

  await openDashboard(page);

  await expect(hero(page).locator('.range-value')).toHaveText('40h');
});

test('withoutAWorkScheduleADayStaysTwentyFourHours', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_WAITS));

  await openDashboard(page);

  await expect(stat(page, 'p90')).toHaveText('p904.2d');
});

test('aHolidayIsSkipped', async ({ page, data }) => {
  const readyAt = readyAtNineOnTheFirstOf(1);
  const holiday = new Date(readyAt + DAY_MS).toISOString().slice(0, 10);
  await data.setPullRequests(lastMonthWaiting([3 * WORKING_DAY_HOURS]));
  await page.addInitScript(
    (schedule) => {
      localStorage.setItem('fluxion.workSchedule', JSON.stringify(schedule));
    },
    { ...EVERY_DAY_NINE_TO_FIVE, holidays: [holiday] },
  );

  await openDashboard(page);

  await expect(hero(page).locator('.range-value')).toHaveText('2.0d');
});

test('aHolidayAddedInSettingsIsSkippedAndShownInTheScheduleLine', async ({ page, data }) => {
  const readyAt = readyAtNineOnTheFirstOf(1);
  const holiday = new Date(readyAt + DAY_MS).toISOString().slice(0, 10);
  await data.setPullRequests(lastMonthWaiting([3 * WORKING_DAY_HOURS]));
  await openWithEveryDayNineToFive(page);
  await expect(hero(page).locator('.range-value')).toHaveText('3.0d');
  await openSettings(page);

  await page.getByLabel('Holiday date').fill(holiday);
  await page.getByRole('button', { name: 'Add holiday' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(hero(page).locator('.range-value')).toHaveText('2.0d');
  await expect(page.getByText(/working time:/)).toContainText(`holidays ${holiday}`);
});

test('aHolidayRemovedInSettingsIsCountedAgain', async ({ page, data }) => {
  const readyAt = readyAtNineOnTheFirstOf(1);
  const holiday = new Date(readyAt + DAY_MS).toISOString().slice(0, 10);
  await data.setPullRequests(lastMonthWaiting([3 * WORKING_DAY_HOURS]));
  await openWithEveryDayNineToFive(page);
  await openSettings(page);
  await page.getByLabel('Holiday date').fill(holiday);
  await page.getByLabel('Holiday date').press('Enter');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(hero(page).locator('.range-value')).toHaveText('2.0d');
  await openSettings(page);

  await page.getByRole('button', { name: `Remove holiday ${holiday}` }).click();
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(hero(page).locator('.range-value')).toHaveText('3.0d');
});

test('aCountryAndRegionChosenInSettingsAreShownInTheScheduleLine', async ({ page, data }) => {
  await data.setPullRequests(lastMonthWaiting(SPREAD_WAITS));
  await openWithEveryDayNineToFive(page);
  await openSettings(page);

  await page.getByLabel('Country').selectOption('DE');
  await page.getByLabel('Region').selectOption('DE-BY');
  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByText(/working time:/)).toContainText('public holidays DE-BY');
});
