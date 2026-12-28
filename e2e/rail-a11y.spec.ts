import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';

const HOUR_MS = 60 * 60 * 1000;

function pullRequest(number: number, mergedAgoMs: number, lines: number): PullRequestActivity {
  const mergedAt = new Date(Date.now() - mergedAgoMs);
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(mergedAt.getTime() - HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt: mergedAt.toISOString(),
    additions: lines,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function recentPullRequests(sizes: number[]): PullRequestActivity[] {
  return sizes.map((lines, index) => pullRequest(index + 1, HOUR_MS, lines));
}

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('arrowDownMovesSelectionToTheNextMetric', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('option', { selected: true }).focus();

  await page.keyboard.press('ArrowDown');

  await expect(page.getByRole('option', { selected: true })).toHaveText(/Total review time/);
  await expect(page.getByRole('option', { selected: true })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Total review time');
});

test('arrowUpMovesSelectionToThePreviousMetric', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('option', { name: /^PR size/ }).click();
  await page.getByRole('option', { selected: true }).focus();

  await page.keyboard.press('ArrowUp');

  await expect(page.getByRole('option', { selected: true })).toHaveText(/PRs merged/);
});

test('arrowKeysDoNotWrapAtTheEnds', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('option', { selected: true }).focus();

  await page.keyboard.press('ArrowUp');

  await expect(page.getByRole('option', { selected: true })).toHaveText(/Review waiting time/);
});

test('endJumpsToTheLastMetric', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('option', { selected: true }).focus();

  await page.keyboard.press('End');

  await expect(page.getByRole('option', { selected: true })).toHaveText(/Agent PR share/);
});

test('homeJumpsToTheFirstMetric', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('option', { name: /^PR size/ }).click();
  await page.getByRole('option', { selected: true }).focus();

  await page.keyboard.press('Home');

  await expect(page.getByRole('option', { selected: true })).toHaveText(/Review waiting time/);
});

test('railIsASingleTabStop', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.locator('[role="option"][tabindex="0"]')).toHaveCount(1);
  const metrics = await page.getByRole('option').count();
  await expect(page.locator('[role="option"][tabindex="-1"]')).toHaveCount(metrics - 1);
});

test('tabOrderIsTopBarThenGroupTabsThenLocalCacheStripThenRailThenStage', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Refresh' })).toBeFocused();
  await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: 'Sprint' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Storage' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Goodhart’s law' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Pull requests' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Git history' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Save this range' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch', { name: 'Auto-save' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('option', { selected: true })).toBeFocused();
  await page.getByRole('button', { name: '↻ Replay' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'View data' })).toBeFocused();
});

test('rowAccessibleNameCarriesMetricValueAndTrend', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([30, 30, 30, 30, 30]));

  await openDashboard(page);

  await expect(page.getByRole('option', { name: 'PR size, 30, trend · not enough periods' })).toBeVisible();
});

test('rowAccessibleNameSaysLowSampleWhenItApplies', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30]));

  await openDashboard(page);

  await expect(page.getByRole('option', { name: 'PR size, 20, trend · not enough periods, low sample' })).toBeVisible();
});
