import type { Page } from '@playwright/test';
import type { PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test } from '#e2e/fixtures.ts';
import { metricRow, openDashboard, reviewedPullRequests } from '#e2e/pull-requests.ts';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const BUSY = { lines: 10, waitingHours: 2, totalHours: 24 };
const QUIET = { lines: 10, waitingHours: 6, totalHours: 48 };

const pullRequests: PullRequestActivity[] = reviewedPullRequests([
  ...Array.from({ length: 5 }, () => BUSY),
  QUIET,
  QUIET,
]);

function readyDayOf(index: number): { id: string; short: string } {
  const readyAt = new Date(pullRequests[index]?.createdAt ?? 0);
  const id = WEEKDAYS[readyAt.getUTCDay()] ?? '';
  return { id, short: `${id.charAt(0).toUpperCase()}${id.slice(1)}` };
}

const busyDay = readyDayOf(0);
const quietDay = readyDayOf(5);

function chart(page: Page) {
  return page.getByRole('figure', { name: 'Review waiting time by weekday' });
}

function bar(page: Page, name: string) {
  return chart(page).getByRole('img', { name, exact: true });
}

async function openWaitingTime(page: Page): Promise<void> {
  await openDashboard(page);
  await metricRow(page, 'Review waiting time').click();
}

test.beforeEach(async ({ data }) => {
  await data.setPullRequests(pullRequests);
});

test('thePanelAppearsUnderReviewWaitingTimeButNotUnderPrSize', async ({ page }) => {
  await openDashboard(page);
  await metricRow(page, 'PR size').click();
  await expect(chart(page)).toHaveCount(0);

  await metricRow(page, 'Review waiting time').click();

  await expect(chart(page)).toBeVisible();
});

for (const metric of ['Total review time', 'Comments']) {
  test(`thePanelAppearsUnder ${metric}`, async ({ page }) => {
    await openDashboard(page);

    await metricRow(page, metric).click();

    await expect(page.getByRole('figure', { name: `${metric} by weekday` })).toBeVisible();
  });
}

test('everyWeekdayShowsItsPullRequestCount', async ({ page }) => {
  await openWaitingTime(page);

  await expect(chart(page).locator('.axis.x')).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  await expect(
    chart(page)
      .locator('.bin-count')
      .filter({ hasNotText: /^0 PRs$/ }),
  ).toHaveCount(2);
});

test('aWeekdayWithFewPullRequestsIsFlaggedAsALowSample', async ({ page }) => {
  await openWaitingTime(page);

  await expect(chart(page).locator('.bin-count').filter({ hasText: 'low n' })).toHaveText(['2 PRs · low n']);
});

test('aWeekdayShowsItsMedianAndP90', async ({ page }) => {
  await openWaitingTime(page);

  await expect(bar(page, `${busyDay.short} · median 2.0h`)).toHaveCount(1);
  await expect(bar(page, `${busyDay.short} · p90 2.0h`)).toHaveCount(1);
});

test('aLowSampleWeekdayShowsItsMedianAndNoP90', async ({ page }) => {
  await openWaitingTime(page);

  await expect(bar(page, `${quietDay.short} · median 6.0h`)).toHaveCount(1);
  await expect(chart(page).getByRole('img', { name: new RegExp(`^${quietDay.short} · p90`) })).toHaveCount(0);
});

test('thePullRequestsReadyOnANonWorkingDayAreStated', async ({ page }) => {
  await page.addInitScript((day) => {
    const schedule = { days: [day], start: '00:00', end: '23:59', timeZone: 'UTC' };
    localStorage.setItem('fluxion.workSchedule', JSON.stringify(schedule));
  }, busyDay.id);

  await openWaitingTime(page);

  await expect(chart(page).locator('.axis.x')).toHaveText([busyDay.short]);
  await expect(chart(page)).toContainText('2 PRs left out: ready for review on a non-working day');
});
