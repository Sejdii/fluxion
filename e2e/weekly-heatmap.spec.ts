import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect, test } from './fixtures.js';
import { HOUR_MS, metricRow, openDashboard, recentPullRequests } from './pull-requests.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const READY_BEFORE_MERGE_HOURS = 5;

async function openPrsMerged(page: Page): Promise<void> {
  await openDashboard(page);
  await metricRow(page, 'PRs merged').click();
}

function heatmap(page: Page) {
  return page.getByRole('figure', { name: 'Weekly heatmap' });
}

function readyEarlier(pullRequests: FetchedPullRequest[]): FetchedPullRequest[] {
  return pullRequests.map((pullRequest) => ({
    ...pullRequest,
    createdAt: new Date(Date.parse(pullRequest.mergedAt ?? '') - READY_BEFORE_MERGE_HOURS * HOUR_MS).toISOString(),
  }));
}

function utcCellOf(timestamp: string): string {
  const moment = new Date(timestamp);
  const hour = String(moment.getUTCHours()).padStart(2, '0');
  return `${DAY_NAMES[moment.getUTCDay()]} ${hour}:00–${hour}:59 · 2 PRs`;
}

function filledCells(page: Page) {
  return heatmap(page).locator('.heatmap-cell:not(.blank)');
}

test('theHeatmapPlacesTheMergedPrsAtTheUtcHourOfTheirMerge', async ({ page, data }) => {
  const pullRequests = readyEarlier(recentPullRequests([10, 20]));
  await data.setPullRequests(pullRequests);

  await openPrsMerged(page);

  await expect(filledCells(page)).toHaveCount(1);
  await expect(filledCells(page)).toHaveAttribute(
    'aria-label',
    new RegExp(`^${utcCellOf(pullRequests[0]?.mergedAt ?? '')}`),
  );
});

test('switchingToReadyForReviewPlacesThePrsAtTheHourTheyBecameReady', async ({ page, data }) => {
  const pullRequests = readyEarlier(recentPullRequests([10, 20]));
  await data.setPullRequests(pullRequests);

  await openPrsMerged(page);
  await heatmap(page).getByRole('button', { name: 'Ready for review' }).click();

  await expect(heatmap(page).getByRole('button', { name: 'Ready for review' })).toHaveAttribute('aria-pressed', 'true');
  await expect(filledCells(page)).toHaveAttribute(
    'aria-label',
    new RegExp(`^${utcCellOf(pullRequests[0]?.createdAt ?? '')}`),
  );
});

test('allTwentyFourHoursFitThePanelWithoutScrolling', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10]));

  await openPrsMerged(page);

  const grid = heatmap(page).locator('.heatmap-grid');
  await expect(grid.locator('.heatmap-hour')).toHaveCount(24);
  expect(await grid.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test('aCellTooltipShowsItsCountAndShare', async ({ page, data }) => {
  const pullRequests = readyEarlier(recentPullRequests([10, 20]));
  await data.setPullRequests(pullRequests);

  await openPrsMerged(page);
  await filledCells(page).hover();

  await expect(page.getByRole('tooltip')).toHaveText(`${utcCellOf(pullRequests[0]?.mergedAt ?? '')} · 100% of shown`);
});
