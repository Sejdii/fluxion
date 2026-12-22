import type { Page } from '@playwright/test';
import { DataError } from '../packages/core/src/index.js';
import { expect, test } from './fixtures.js';
import { metricRow, openDashboard, openSettings, recentPullRequests } from './pull-requests.js';

const API = '**/api/pr/jobs?*';
const PROGRESS = /\d+ of \d+ months fetched/;

function period(page: Page, name: string) {
  return page.getByRole('group', { name: 'Period' }).getByRole('button', { name });
}

async function holdLoads(page: Page): Promise<() => Promise<void>> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(API, async (route) => {
    await gate;
    await route.continue();
  });
  return async () => {
    release();
  };
}

test('refreshingClearsOldRowsAndChartsAndDisablesTheControlsUntilTheLoadEnds', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await openSettings(page);
  const release = await holdLoads(page);

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(page.getByRole('img', { name: /per period/ })).toHaveCount(0);
  await expect(page.getByRole('status')).toBeVisible();
  await expect(period(page, 'Month')).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'acme/app' })).toBeDisabled();
  await release();
  await expect(metricRow(page, 'PR size')).toContainText('30');
  await expect(period(page, 'Month')).toBeEnabled();
});

test('theFirstLoadShowsTheSkeletonWithoutSettings', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = await holdLoads(page);

  await page.goto('/');

  await expect(page.getByRole('status')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0);
  await release();
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('aLoadFasterThanTheDelayNeverShowsTheSkeleton', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  const release = await holdLoads(page);

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByTestId('loading-layer')).toHaveCSS('opacity', '0');
  await release();
  await expect(page.getByTestId('loading-layer')).toHaveCount(0);
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('theStatusLineCyclesThroughTheMessages', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = await holdLoads(page);

  await page.goto('/');

  await expect(page.getByRole('status')).toHaveText(/^Loading all \d+ metrics…$/);
  await expect(page.getByRole('status')).toHaveText('Fetching 5 merged pull requests…');
  await release();
});

test('theLoadingScreenShowsAsManyMetricsAsTheRail', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = await holdLoads(page);
  await page.goto('/');
  const status = await page.getByRole('status').innerText();
  const placeholders = await page.getByTestId('metric-placeholder').count();

  await release();

  await expect(page.getByRole('option')).toHaveCount(placeholders);
  expect(status).toBe(`Loading all ${placeholders} metrics…`);
});

test('aFailedReloadShowsTheErrorWithoutOldDataAndRetryLoadsTheData', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  data.failWith(new DataError('boom'));

  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByRole('alert')).toContainText('boom');
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(page.getByRole('img', { name: /per period/ })).toHaveCount(0);
  await expect(period(page, 'Month')).toBeEnabled();
  data.failWith(null);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(metricRow(page, 'PR size')).toContainText('30');
  await expect(period(page, 'Month')).toHaveAttribute('aria-pressed', 'true');
});

function firstOfTheMonthElevenMonthsAgo(): string {
  const today = new Date();
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1)).toISOString().slice(0, 10);
}

test('aBusyRepositoryOpensOnTheLastTwelveMonthsWithoutANotice', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests(Array.from({ length: 501 }, () => 10)));

  await openDashboard(page);
  await openSettings(page);

  await expect(page.getByLabel('From')).toHaveValue(firstOfTheMonthElevenMonthsAgo());
  await expect(page.getByRole('note')).toHaveCount(0);
});

test('theSettingsOfferNoComparisonAndNoLargeLoadThreshold', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await openSettings(page);

  await expect(page.getByText('Compare with previous range')).toHaveCount(0);
  await expect(page.getByRole('spinbutton', { name: /Large load threshold/ })).toHaveCount(0);
});

test('aSlowLoadShowsItsProgressUntilTheDataArrives', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = data.holdCurrentMonth();

  await page.goto('/');

  await expect(page.getByText(PROGRESS)).toBeVisible();
  release();
  await expect(metricRow(page, 'PR size')).toContainText('30');
  await expect(page.getByText(PROGRESS)).toHaveCount(0);
});

test('aSlowLoadThatFailsShowsTheErrorAndRetryLoadsTheData', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = data.holdCurrentMonth();
  await page.goto('/');
  await expect(page.getByText(PROGRESS)).toBeVisible();

  data.failWith(new DataError('boom'));
  release();

  await expect(page.getByRole('alert')).toContainText('boom');
  data.failWith(null);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(metricRow(page, 'PR size')).toContainText('30');
});

test('cancellingASlowLoadEnablesTheControlsAndLoadingAgainLoadsTheData', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  const release = data.holdCurrentMonth();
  await page.goto('/');

  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(page.getByText('Pull requests not loaded')).toBeVisible();
  await expect(period(page, 'Month')).toBeEnabled();
  release();
  await page.getByRole('button', { name: 'Load pull requests' }).click();
  await expect(metricRow(page, 'PR size')).toContainText('30');
});
