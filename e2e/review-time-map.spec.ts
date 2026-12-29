import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';
import { HOUR_MS, metricRow, openDashboard } from '#e2e/pull-requests.ts';

const DAY_MS = 24 * HOUR_MS;

function reviewed(number: number, mergedDaysAgo: number): PullRequestActivity {
  const mergedAt = Date.now() - mergedDaysAgo * DAY_MS;
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(mergedAt - 8 * HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt: new Date(mergedAt).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: [{ actor: new Account('bob', false), at: new Date(mergedAt - 6 * HOUR_MS).toISOString() }],
    reviewComments: [],
    reviews: [],
  };
}

function monthOf(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 7);
}

const RECENT = 5;
const EARLIER = 70;

const pullRequests = [reviewed(1, RECENT), reviewed(2, RECENT), reviewed(3, RECENT), reviewed(4, EARLIER)];

function map(page: Page) {
  return page.getByRole('figure', { name: 'Review time map' });
}

function dots(page: Page) {
  return map(page).getByRole('button', { name: /^acme\/app #/ });
}

function period(page: Page, daysAgo: number) {
  return page.locator('.chart').getByRole('button', { name: `Show ${monthOf(daysAgo)}` });
}

test('clickingAPeriodNarrowsTheMapAndClickingItAgainRestoresIt', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);
  await metricRow(page, 'Total review time').click();

  await period(page, EARLIER).click();

  await expect(dots(page)).toHaveCount(1);
  await expect(map(page)).toContainText(`Showing ${monthOf(EARLIER)} · 1 merged PR`);

  await period(page, EARLIER).click();

  await expect(dots(page)).toHaveCount(4);
  await expect(map(page)).toContainText('Showing the whole range');
});
