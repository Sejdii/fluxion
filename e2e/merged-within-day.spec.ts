import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect, test } from './fixtures.js';
import { HOUR_MS, metricRow, openDashboard } from './pull-requests.js';

const DAY_MS = 24 * HOUR_MS;
const QUICK = 5;
const SLOW = 26;

function merged(number: number, hoursToMerge: number): FetchedPullRequest {
  const mergedAt = Date.now() - 2 * DAY_MS;
  return {
    number,
    author: { login: 'ann', isBot: false },
    createdAt: new Date(mergedAt - hoursToMerge * HOUR_MS).toISOString(),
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
