import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect, test } from './fixtures.js';
import { HOUR_MS, metricRow, openDashboard } from './pull-requests.js';

const DAY_MS = 24 * HOUR_MS;

function merged(number: number, mergedDaysAgo: number, commented: boolean): FetchedPullRequest {
  const mergedAt = Date.now() - mergedDaysAgo * DAY_MS;
  return {
    number,
    author: { login: 'ann', isBot: false },
    createdAt: new Date(mergedAt - 4 * HOUR_MS).toISOString(),
    mergedAt: new Date(mergedAt).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments: commented
      ? [{ actor: { login: 'bob', isBot: false }, at: new Date(mergedAt - HOUR_MS).toISOString() }]
      : [],
    reviewComments: [],
    reviews: [],
  };
}

const EARLIER = 70;
const pullRequests = [
  merged(1, 2, true),
  merged(2, 2, true),
  merged(3, 2, false),
  merged(4, EARLIER, false),
  merged(5, EARLIER, false),
];

function panel(page: Page) {
  return page.getByRole('figure', { name: 'Commented PRs' });
}

test('thePanelAppearsUnderCommentsWithTheShareOverTheRange', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);

  await metricRow(page, 'Comments').click();

  await expect(panel(page)).toContainText('40% over the range (2 of 5 PRs)');
});

test('thePanelShowsTheCountsBehindEachPeriodInATooltip', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);
  await metricRow(page, 'Comments').click();

  await panel(page).getByRole('listitem').last().hover();

  await expect(panel(page).getByRole('status')).toContainText('2 of 3 PRs commented (66.7%)');
});

test('thePanelShowsALowSampleFlagAndATrendVerdict', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);
  await metricRow(page, 'Comments').click();

  await expect(panel(page).locator('.share-bar.low').first()).toBeVisible();
  await expect(panel(page).locator('.share-verdict')).toContainText('not enough periods');
});

async function expectNoPanelUnder(page: Page, names: string[]): Promise<void> {
  for (const name of names) {
    await metricRow(page, name).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
    await expect(panel(page)).toHaveCount(0);
  }
}

test('thePanelAppearsUnderNoOtherMetricAndNotInThePicker', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);
  await expect(metricRow(page, 'Commented')).toHaveCount(0);

  await expectNoPanelUnder(page, ['Review waiting time', 'Total review time', 'PRs merged', 'PR size', 'Reviewers']);
});

test('thePanelFollowsTheSelectedPeriod', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);
  await metricRow(page, 'Comments').click();
  const bars = panel(page).getByRole('listitem');
  const monthly = await bars.count();

  await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: 'Year' }).click();

  await expect.poll(() => bars.count()).toBeLessThan(monthly);
});
