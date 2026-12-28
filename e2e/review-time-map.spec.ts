import type { Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';
import { HOUR_MS, metricRow, openDashboard } from '#e2e/pull-requests.ts';

const DAY_MS = 24 * HOUR_MS;

interface Review {
  number: number;
  mergedDaysAgo: number;
  waitingHours: number;
  completionHours?: number;
  comments?: number;
}

function reviewed({ number, mergedDaysAgo, waitingHours, completionHours, comments = 0 }: Review): PullRequestActivity {
  const merged = Date.now() - mergedDaysAgo * DAY_MS;
  const total = waitingHours + (completionHours ?? 0);
  const readyAt = merged - total * HOUR_MS;
  const respondedAt = readyAt + waitingHours * HOUR_MS;
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(readyAt).toISOString(),
    state: 'merged',
    mergedAt: new Date(merged).toISOString(),
    additions: 10,
    deletions: 0,
    draftEvents: [],
    comments:
      completionHours === undefined
        ? []
        : Array.from({ length: Math.max(1, comments) }, () => ({
            actor: new Account('bob', false),
            at: new Date(respondedAt).toISOString(),
          })),
    reviewComments: [],
    reviews: [],
  };
}

function monthOf(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 7);
}

const RECENT = 5;
const EARLIER = 70;

const pullRequests = [
  reviewed({ number: 1, mergedDaysAgo: RECENT, waitingHours: 2, completionHours: 6, comments: 3 }),
  reviewed({ number: 2, mergedDaysAgo: RECENT, waitingHours: 30, completionHours: 1 }),
  reviewed({ number: 3, mergedDaysAgo: RECENT, waitingHours: 4 }),
  reviewed({ number: 4, mergedDaysAgo: EARLIER, waitingHours: 1, completionHours: 20 }),
];

async function openTotalReviewTime(page: Page): Promise<void> {
  await openDashboard(page);
  await metricRow(page, 'Total review time').click();
}

function map(page: Page) {
  return page.getByRole('figure', { name: 'Review time map' });
}

function dots(page: Page) {
  return map(page).getByRole('button', { name: /^acme\/app #/ });
}

function period(page: Page, daysAgo: number) {
  return page.locator('.chart').getByRole('button', { name: `Show ${monthOf(daysAgo)}` });
}

test('theMapShowsEveryMergedPullRequestOfTheRangeAsADot', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);

  await openTotalReviewTime(page);

  await expect(dots(page)).toHaveCount(4);
  await expect(map(page)).toContainText('Showing the whole range · 4 merged PRs');
});

async function expectNoMapUnder(page: Page, names: string[]): Promise<void> {
  for (const name of names) {
    await metricRow(page, name).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
    await expect(map(page)).toHaveCount(0);
  }
}

test('theMapAppearsUnderNoOtherMetric', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openDashboard(page);

  await expectNoMapUnder(page, ['Review waiting time', 'PRs merged', 'PR size', 'Comments', 'Reviewers']);
});

test('theFourCornersAndTheLaneAreLabelled', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);

  await openTotalReviewTime(page);

  await expect(map(page).locator('.corner')).toHaveText([
    'Merged without response',
    'Quick pickup, slow finish',
    'Slow pickup, slow finish',
    'Quick pickup, quick finish',
    'Slow pickup, quick finish',
  ]);
});

test('aPullRequestWithoutAHumanResponseSitsInTheLane', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);

  await openTotalReviewTime(page);

  const unanswered = map(page).locator('.map-dot.unanswered');
  await expect(unanswered).toHaveCount(1);
  await expect(unanswered).toHaveAttribute('aria-label', /^acme\/app #3 · waiting 4\.0h · completion no response/);
});

test('clickingAPeriodNarrowsTheMapAndClickingItAgainRestoresIt', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await period(page, EARLIER).click();

  await expect(dots(page)).toHaveCount(1);
  await expect(map(page)).toContainText(`Showing ${monthOf(EARLIER)} · 1 merged PR`);

  await period(page, EARLIER).click();

  await expect(dots(page)).toHaveCount(4);
  await expect(map(page)).toContainText('Showing the whole range');
});

test('aPeriodWithNoMergedPullRequestsSaysSoInsteadOfDrawingAnEmptyMap', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await period(page, 40).click();

  await expect(map(page)).toContainText(`No merged PRs in ${monthOf(40)}`);
  await expect(dots(page)).toHaveCount(0);
});

test('theMedianLinesFollowThePullRequestsShown', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);
  const waitingLine = map(page).locator('.median-line.waiting');
  const before = await waitingLine.getAttribute('x1');

  await period(page, EARLIER).click();

  await expect(map(page).locator('.map-legend')).toContainText('median waiting 1.0h');
  expect(await waitingLine.getAttribute('x1')).not.toBe(before);
});

test('hoveringADotShowsItsRepositoryNumberAndTimes', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await map(page)
    .getByRole('button', { name: /^acme\/app #1 / })
    .hover();

  await expect(page.getByRole('tooltip')).toHaveText(
    'acme/app #1 · waiting 2.0h · completion 6.0h · total 8.0h · 3 comments',
  );
});

test('noTimelineShowsBeforeADotIsClicked', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);

  await openTotalReviewTime(page);

  await expect(page.getByRole('region', { name: /^Timeline of/ })).toHaveCount(0);
});

test('clickingADotShowsItsTimelineWithALinkToThePullRequest', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await map(page)
    .getByRole('button', { name: /^acme\/app #1 / })
    .click();

  const timeline = page.getByRole('region', { name: 'Timeline of acme/app #1' });
  await expect(timeline).toContainText('Waiting 2.0h · completion 6.0h · total 8.0h');
  await expect(timeline.locator('.timeline-tick')).toHaveCount(3);
  await expect(timeline.getByRole('link')).toHaveAttribute('href', 'https://github.com/acme/app/pull/1');
});

test('theTimelineOfAPullRequestWithoutAResponseHasOnlyTheWaitingPart', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await map(page)
    .getByRole('button', { name: /^acme\/app #3 / })
    .click();

  const timeline = page.getByRole('region', { name: 'Timeline of acme/app #3' });
  await expect(timeline.locator('.timeline-part.waiting')).toHaveCount(1);
  await expect(timeline.locator('.timeline-part.completion')).toHaveCount(0);
  await expect(timeline).toContainText('merged without a human response');
});

test('noAuthorNameAppearsOnTheMapOrItsTimeline', async ({ page, data }) => {
  await data.setPullRequests(pullRequests);
  await openTotalReviewTime(page);

  await map(page)
    .getByRole('button', { name: /^acme\/app #1 / })
    .click();

  await expect(map(page)).not.toContainText(/\bann\b|\bbob\b/);
  expect(await map(page).innerHTML()).not.toMatch(/\bann\b|\bbob\b/);
});
