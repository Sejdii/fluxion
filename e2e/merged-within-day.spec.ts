import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';
import { HOUR_MS, metricRow, openDashboard } from '#e2e/pull-requests.ts';

const DAY_MS = 24 * HOUR_MS;
const QUICK = 5;
const SLOW = 26;

function merged(number: number, hoursToMerge: number): PullRequestActivity {
  const mergedAt = Date.now() - 2 * DAY_MS;
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(mergedAt - hoursToMerge * HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt: new Date(mergedAt).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

function panel(page: Page) {
  return page.getByRole('figure', { name: 'Merged within a day' });
}

test('thePanelAppearsUnderTotalReviewTimeBeforeTheReviewTimeMap', async ({ page, data }) => {
  await data.setPullRequests([merged(1, QUICK), merged(2, SLOW)]);
  await openDashboard(page);
  await expect(metricRow(page, 'Merged within')).toHaveCount(0);

  await metricRow(page, 'Total review time').click();

  await expect(panel(page)).toContainText('50% over the range (1 of 2 PRs)');
  await expect(panel(page)).toContainText('within 24 hours');
  await expect(page.locator('figure').nth(0)).toHaveAccessibleName('Merged within a day');
  await expect(page.locator('figure').nth(1)).toHaveClass(/review-time-map/);
});
