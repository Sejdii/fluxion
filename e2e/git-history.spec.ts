import { test as base, expect } from '@playwright/test';
import { InMemoryGitHistorySource } from '@fluxion/git-history';
import { repository } from '#e2e/fixtures.ts';
import { startInMemoryDashboard, type InMemoryDashboard } from '#e2e/in-memory-dashboard.ts';
import { resolve } from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;

function commitsPerMonth(additions: number[]) {
  return additions.map((lines, index) => ({
    authorEmail: 'ann@acme.dev',
    coAuthorEmails: [],
    committedAt: new Date(Date.now() - (additions.length - index) * 30 * DAY_MS).toISOString(),
    additions: lines,
    deletions: 1,
    isRevert: false,
  }));
}

const test = base.extend<{ dashboard: InMemoryDashboard }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires object destructuring for fixture dependencies
  dashboard: async ({}, use) => {
    const history = new InMemoryGitHistorySource();
    history.set(resolve(process.cwd(), repository.name), commitsPerMonth([10, 20, 30, 40, 50, 60, 70, 80]));
    const dashboard = await startInMemoryDashboard([repository], history);
    await use(dashboard);
    await dashboard.close();
  },
  baseURL: async ({ dashboard }, use) => {
    await use(dashboard.url);
  },
});

test('gitHistoryHasFiveChartsWhoseSwitchesChangeWhatIsDrawnWithoutARequest', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await expect(page.getByRole('img', { name: 'Lines changed per period' })).toBeVisible();
  const rail = page.getByRole('listbox', { name: 'Metrics' });
  await expect(rail.getByRole('option')).toHaveCount(5);
  await expect(rail.getByRole('option', { selected: true })).toHaveText(/Lines changed/);
  expect(requests.some((path) => path.startsWith('/api/git/jobs'))).toBe(true);
  expect(requests.some((path) => path.startsWith('/api/pr'))).toBe(false);
  const before = requests.length;

  const lines = page.getByRole('group', { name: 'Lines' });
  const statistic = page.getByRole('group', { name: 'Statistic' });
  await lines.getByRole('button', { name: 'Deleted' }).click();
  await statistic.getByRole('button', { name: 'Daily rate' }).click();
  await expect(page.getByRole('img', { name: 'Daily rate of lines deleted per period' })).toBeVisible();
  await rail.getByRole('option', { name: /^Commits/ }).click();
  await expect(page.getByRole('img', { name: 'Commits per period' })).toBeVisible();
  await expect(lines).toHaveCount(0);
  await rail.getByRole('option', { name: /^Lines changed/ }).click();
  await expect(page.getByRole('img', { name: 'Daily rate of lines deleted per period' })).toBeVisible();
  expect(requests).toHaveLength(before);
});

test('theWeekdayBreakdownAppearsUnderTheCommitsChart', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await page
    .getByRole('listbox', { name: 'Metrics' })
    .getByRole('option', { name: /^Commits/ })
    .click();

  await expect(page.getByRole('figure', { name: 'Commits by weekday' })).toBeVisible();
});

test('theWeekdayBreakdownFollowsTheLinesSwitch', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await expect(page.getByRole('figure', { name: 'Lines changed by weekday' })).toBeVisible();
  const lines = page.getByRole('group', { name: 'Lines' });

  await lines.getByRole('button', { name: 'Added' }).click();
  await expect(page.getByRole('figure', { name: 'Lines added by weekday' })).toBeVisible();
  await lines.getByRole('button', { name: 'Deleted' }).click();
  await expect(page.getByRole('figure', { name: 'Lines deleted by weekday' })).toBeVisible();
});
