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
  await expect(page.getByRole('application', { name: /choose periods$/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'View data' })).toBeFocused();
});
