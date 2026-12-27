import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect, test } from './fixtures.js';
import { metricRow, openDashboard, reviewedPullRequests } from './pull-requests.js';

const SMALL = { lines: 10, waitingHours: 2, totalHours: 8 };
const SLOW_SMALL = { lines: 10, waitingHours: 6, totalHours: 30 };
const FEW_MEDIUM = { lines: 100, waitingHours: 3, totalHours: 4 };
const LARGE = { lines: 600, waitingHours: 12, totalHours: 20 };

const pullRequests: FetchedPullRequest[] = reviewedPullRequests([
  ...Array.from({ length: 4 }, () => SMALL),
  SLOW_SMALL,
  FEW_MEDIUM,
  FEW_MEDIUM,
  ...Array.from({ length: 5 }, () => LARGE),
]);

function chart(page: Page) {
  return page.getByRole('figure', { name: 'Review time by size' });
}

function bars(page: Page) {
  return chart(page).locator('.grouped-bar');
}

function bar(page: Page, name: string) {
  return chart(page).getByRole('img', { name, exact: true });
}

async function openPrSize(page: Page): Promise<void> {
  await openDashboard(page);
  await metricRow(page, 'PR size').click();
}

test.beforeEach(async ({ data }) => {
  await data.setPullRequests(pullRequests);
});

test('theChartAppearsUnderPrSizeAndNoOtherMetric', async ({ page }) => {
  await openDashboard(page);
  await expect(chart(page)).toHaveCount(0);

  await metricRow(page, 'PR size').click();

  await expect(chart(page)).toBeVisible();
});

test('everyBinStaysInItsPlaceWithItsPullRequestCount', async ({ page }) => {
  await openPrSize(page);

  await expect(chart(page).locator('.axis.x')).toHaveText(['<50', '50–199', '200–499', '500–999', '1000+']);
  await expect(chart(page).locator('.bin-count')).toHaveText(['5 PRs', '2 PRs · low n', '0 PRs', '5 PRs', '0 PRs']);
});

test('theMedianViewShowsTwoBarsPerBinThatHasPullRequests', async ({ page }) => {
  await openPrSize(page);

  await expect(bars(page)).toHaveCount(6);
});

test('theMedianViewFadesTheBarsOfASmallBin', async ({ page }) => {
  await openPrSize(page);

  await expect(chart(page).locator('.grouped-bar.faded')).toHaveCount(2);
});

test('eachBarShowsItsValue', async ({ page }) => {
  await openPrSize(page);

  await expect(chart(page).locator('.value-label')).toHaveText(['2.0h', '8.0h', '3.0h', '4.0h', '12h', '20h']);
});

test('theP90ViewHasNoBarsForASmallBin', async ({ page }) => {
  await openPrSize(page);

  await chart(page).getByRole('button', { name: 'p90' }).click();

  await expect(bars(page)).toHaveCount(4);
  await expect(bar(page, '50–199 lines · waiting p90 3.0h')).toHaveCount(0);
});

test('theSwitchChangesTheStatisticOfTheBarsWithoutANewQuery', async ({ page }) => {
  await openPrSize(page);
  await expect(bar(page, '<50 lines · total median 8.0h')).toHaveCount(1);
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  await chart(page).getByRole('button', { name: 'p90' }).click();

  await expect(bar(page, '<50 lines · total p90 30h')).toHaveCount(1);
  expect(requests).toEqual([]);
});

test('hoveringABarShowsItsBinStatisticAndValue', async ({ page }) => {
  await openPrSize(page);

  await bar(page, '500–999 lines · waiting median 12h').hover();

  await expect(page.getByRole('tooltip')).toHaveText('500–999 lineswaiting median 12h');
});
