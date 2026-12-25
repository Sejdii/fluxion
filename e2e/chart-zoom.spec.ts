import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/core/src/index.js';
import { expect, test } from './fixtures.js';
import { HOUR_MS, metricRow, openDashboard } from './pull-requests.js';

const MONTHS = 12;
const PER_MONTH = 5;
const NOW = new Date();

function firstDayOf(month: number): string {
  return new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth() - (MONTHS - 1) + month, 1))
    .toISOString()
    .slice(0, 10);
}

function lastDayOf(month: number): string {
  if (month === MONTHS - 1) return NOW.toISOString().slice(0, 10);
  return new Date(Date.parse(firstDayOf(month + 1)) - 24 * HOUR_MS).toISOString().slice(0, 10);
}

function mergedIn(month: number, index: number): FetchedPullRequest {
  const planned = Date.parse(firstDayOf(month)) + 12 * HOUR_MS;
  const merged = Math.min(planned, Date.now() - HOUR_MS);
  return {
    number: month * 10 + index + 1,
    author: { login: 'ann', isBot: false },
    createdAt: new Date(merged - HOUR_MS).toISOString(),
    mergedAt: new Date(merged).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function mergedEveryMonth(months: number[]): FetchedPullRequest[] {
  return months.flatMap((month) => Array.from({ length: PER_MONTH }, (_, index) => mergedIn(month, index)));
}

const everyMonth = mergedEveryMonth(Array.from({ length: MONTHS }, (_, month) => month));

const whole = `${firstDayOf(0)} to ${lastDayOf(MONTHS - 1)}`;

const range = (page: Page) => page.locator('.topbar').getByText(/^\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}$/);
const zoomOut = (page: Page) => page.getByRole('button', { name: 'Zoom out' });
const periodButton = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Period' }).getByRole('button', { name });
const highlight = (page: Page) => page.locator('.chart .selection-label');
const band = (page: Page, index: number) => page.locator('.chart .hover').nth(index);

async function centreOf(page: Page, index: number): Promise<{ x: number; y: number }> {
  const box = await band(page, index).boundingBox();
  if (!box) throw new Error(`No period ${index}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function pressOn(page: Page, index: number): Promise<void> {
  const { x, y } = await centreOf(page, index);
  await page.mouse.move(x, y);
  await page.mouse.down();
}

async function moveTo(page: Page, index: number): Promise<void> {
  const { x, y } = await centreOf(page, index);
  await page.mouse.move(x, y, { steps: 5 });
}

async function drag(page: Page, from: number, to: number): Promise<void> {
  await pressOn(page, from);
  await moveTo(page, to);
  await page.mouse.up();
}

async function open(page: Page, metric = 'PRs merged'): Promise<void> {
  await openDashboard(page);
  await metricRow(page, metric).click();
  await expect(range(page)).toHaveText(whole);
}

test.beforeEach(async ({ data }) => {
  await data.setPullRequests(everyMonth);
});

test('draggingAcrossPeriodsZoomsTheRangeToThem', async ({ page }) => {
  await open(page);

  await drag(page, 2, 8);

  await expect(range(page)).toHaveText(`${firstDayOf(2)} to ${lastDayOf(8)}`);
});

test('draggingRightToLeftSelectsTheSameRange', async ({ page }) => {
  await open(page);

  await drag(page, 8, 2);

  await expect(range(page)).toHaveText(`${firstDayOf(2)} to ${lastDayOf(8)}`);
});

test('theHighlightShowsTheDaysOfTheSelection', async ({ page }) => {
  await open(page);

  await pressOn(page, 2);
  await moveTo(page, 4);

  await expect(highlight(page)).toHaveText(`${firstDayOf(2)} → ${lastDayOf(4)}`);
});

test('aDragLeavingThePlotStopsAtTheLastPeriod', async ({ page }) => {
  await open(page);
  await pressOn(page, 6);
  const { y } = await centreOf(page, 6);

  await page.mouse.move(page.viewportSize()?.width ?? 0, y, { steps: 5 });

  await expect(highlight(page)).toHaveText(`${firstDayOf(6)} → ${lastDayOf(MONTHS - 1)}`);
});

test('escapeCancelsADrag', async ({ page }) => {
  await open(page);
  await pressOn(page, 2);
  await moveTo(page, 8);

  await page.keyboard.press('Escape');
  await page.mouse.up();

  await expect(highlight(page)).toHaveCount(0);
  await expect(range(page)).toHaveText(whole);
  await expect(zoomOut(page)).toHaveCount(0);
});

test('theMetricStaysSelectedAfterZooming', async ({ page }) => {
  await open(page, 'PR size');

  await drag(page, 2, 8);

  await expect(range(page)).not.toHaveText(whole);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('PR size');
});

test('aSelectionWithFewPeriodsSwitchesToAFinerPeriod', async ({ page }) => {
  await open(page);

  await drag(page, 2, 3);

  await expect(periodButton(page, 'Week')).toHaveAttribute('aria-pressed', 'true');
});

test('zoomOutRestoresTheRangeAndPeriod', async ({ page }) => {
  await open(page);
  await drag(page, 2, 3);
  await expect(periodButton(page, 'Week')).toHaveAttribute('aria-pressed', 'true');

  await zoomOut(page).click();

  await expect(range(page)).toHaveText(whole);
  await expect(periodButton(page, 'Month')).toHaveAttribute('aria-pressed', 'true');
  await expect(zoomOut(page)).toHaveCount(0);
});

test('zoomOutStaysOnARangeWithoutMergedPullRequests', async ({ page, data }) => {
  await data.setPullRequests(mergedEveryMonth([0, MONTHS - 1]));
  await open(page);

  await drag(page, 3, 5);

  await expect(page.getByText('No merged PRs in this range')).toBeVisible();
  await expect(zoomOut(page)).toBeEnabled();
});

test('aDragWithinOnePeriodIsAClick', async ({ page }) => {
  await open(page, 'Total review time');
  const { x, y } = await centreOf(page, 4);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y, { steps: 3 });
  await page.mouse.up();

  await expect(band(page, 4)).toHaveAttribute('aria-pressed', 'true');
  await expect(range(page)).toHaveText(whole);
});

test('aCancelledDragDoesNotFilterTheReviewTimeMap', async ({ page }) => {
  await open(page, 'Total review time');
  await pressOn(page, 4);
  await moveTo(page, 6);
  await moveTo(page, 4);

  await page.keyboard.press('Escape');
  await page.mouse.up();

  await expect(band(page, 4)).toHaveAttribute('aria-pressed', 'false');
});
