import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { band, centreOf, drag, shownRange } from '#e2e/chart-drag.ts';
import { expect, test } from '#e2e/fixtures.ts';
import { HOUR_MS, metricRow, openDashboard } from '#e2e/pull-requests.ts';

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

function mergedIn(month: number, index: number): PullRequestActivity {
  const planned = Date.parse(firstDayOf(month)) + 12 * HOUR_MS;
  const merged = Math.min(planned, Date.now() - HOUR_MS);
  return {
    number: month * 10 + index + 1,
    author: new Account('ann', false),
    createdAt: new Date(merged - HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt: new Date(merged).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

const everyMonth = Array.from({ length: MONTHS }, (_, month) =>
  Array.from({ length: PER_MONTH }, (_, index) => mergedIn(month, index)),
).flat();

const whole = `${firstDayOf(0)} to ${lastDayOf(MONTHS - 1)}`;

async function open(page: Page, metric = 'PRs merged'): Promise<void> {
  await openDashboard(page);
  await metricRow(page, metric).click();
  await expect(shownRange(page)).toHaveText(whole);
}

test.beforeEach(async ({ data }) => {
  await data.setPullRequests(everyMonth);
});

test('draggingAcrossPeriodsZoomsTheRangeToThem', async ({ page }) => {
  await open(page);

  await drag(page, 2, 8);

  await expect(shownRange(page)).toHaveText(`${firstDayOf(2)} to ${lastDayOf(8)}`);
});

test('aDragWithinOnePeriodIsAClick', async ({ page }) => {
  await open(page, 'Total review time');
  const { x, y } = await centreOf(page, 4);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y, { steps: 3 });
  await page.mouse.up();

  await expect(band(page, 4)).toHaveAttribute('aria-pressed', 'true');
  await expect(shownRange(page)).toHaveText(whole);
});
