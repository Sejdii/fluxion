import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.js';
import { metricRow, openDashboard, waitingPullRequests } from './pull-requests.js';

const SPREAD_ACROSS_ALL_BINS = [0.5, 2, 2, 6, 12, 30, 72, 72, 200];

function distribution(page: Page) {
  return page.getByRole('figure', { name: 'Distribution of review waiting time' });
}

test('theDistributionShowsTheCountOfEachBin', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_ACROSS_ALL_BINS));

  await openDashboard(page);

  await expect(distribution(page).locator('.axis.x')).toHaveText([
    '<1h',
    '1–4h',
    '4–8h',
    '8–24h',
    '1–2d',
    '2–5d',
    '>5d',
  ]);
  await expect(distribution(page).locator('.bin-count')).toHaveText(['1', '2', '1', '1', '1', '2', '1']);
});

test('onlyReviewWaitingTimeShowsADistribution', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_ACROSS_ALL_BINS));

  await openDashboard(page);
  await metricRow(page, 'Total review time').click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Total review time');
  await expect(page.getByRole('figure')).toHaveCount(0);
});

test('aBarTooltipShowsItsCountAndShareOfTheRange', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_ACROSS_ALL_BINS));

  await openDashboard(page);
  await distribution(page).locator('.hover').nth(1).hover();

  await expect(page.getByRole('tooltip')).toHaveText('1–4h2 PRs · 22% of the range');
});

async function centreOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not drawn');
  return box.x + box.width / 2;
}

test('theMedianMarkerSitsInProportionInsideItsBin', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_ACROSS_ALL_BINS));

  await openDashboard(page);

  const eightToTwentyFourHours = await distribution(page).locator('.count-bar').nth(3).boundingBox();
  const median = distribution(page).getByRole('img', { name: 'median' });

  expect(eightToTwentyFourHours).not.toBeNull();
  expect(await centreOf(median)).toBeCloseTo(
    (eightToTwentyFourHours?.x ?? 0) + (eightToTwentyFourHours?.width ?? 0) * 0.25,
    0,
  );
});

test('aMarkerInTheOpenBinIsCentredAndLabelledWithItsValue', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(SPREAD_ACROSS_ALL_BINS));

  await openDashboard(page);

  const overFiveDays = distribution(page).locator('.count-bar').nth(6);
  const p90 = distribution(page).getByRole('img', { name: 'p90 8.3d' });

  expect(await centreOf(p90)).toBeCloseTo(await centreOf(overFiveDays), 0);
});

const LOW_SAMPLE = [2, 2, 6];

test('aLowSampleShowsItsBarsFlaggedAsALowSample', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(LOW_SAMPLE));

  await openDashboard(page);

  await expect(distribution(page).locator('.bin-count')).toHaveText(['0', '2', '1', '0', '0', '0', '0']);
  await expect(distribution(page).locator('.distribution-note')).toHaveText(['low sample']);
});

test('aLowSampleHasAMedianMarkerButNoP90Marker', async ({ page, data }) => {
  await data.setPullRequests(waitingPullRequests(LOW_SAMPLE));

  await openDashboard(page);

  await expect(distribution(page).getByRole('img', { name: 'median' })).toBeVisible();
  await expect(distribution(page).getByRole('img', { name: /^p90/ })).toHaveCount(0);
});

test('aRangeWithNoMergedPrsShowsTheEmptyStateInsteadOfADistribution', async ({ page, data }) => {
  await data.setPullRequests([]);

  await openDashboard(page);

  await expect(page.getByText('No merged PRs in this range')).toBeVisible();
  await expect(distribution(page)).toHaveCount(0);
});
