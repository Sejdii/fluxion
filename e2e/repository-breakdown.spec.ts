import { resolve } from 'node:path';
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { InMemoryGitHistorySource } from '@fluxion/git-history';
import type { RepositoryRef } from '@fluxion/pull-requests';
import { drag, shownRange } from '#e2e/chart-drag.ts';
import { repository } from '#e2e/fixtures.ts';
import { startInMemoryDashboard, type InMemoryDashboard } from '#e2e/in-memory-dashboard.ts';

const lib: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'lib' };
const DAY_MS = 24 * 60 * 60 * 1000;

function commitsDaysAgo(daysAgo: number[]) {
  return daysAgo.map((days) => ({
    authorEmail: 'ann@acme.dev',
    coAuthorEmails: [],
    committedAt: new Date(Date.now() - days * DAY_MS).toISOString(),
    additions: 1,
    deletions: 0,
    isRevert: false,
  }));
}

const test = base.extend<{ dashboard: InMemoryDashboard }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires object destructuring for fixture dependencies
  dashboard: async ({}, use) => {
    const history = new InMemoryGitHistorySource();
    history.set(resolve(process.cwd(), repository.name), commitsDaysAgo([0, 40, 70, 100]));
    history.set(resolve(process.cwd(), lib.name), commitsDaysAgo([0, 40, 40]));
    const dashboard = await startInMemoryDashboard([repository, lib], history);
    await use(dashboard);
    await dashboard.close();
  },
  baseURL: async ({ dashboard }, use) => {
    await use(dashboard.url);
  },
});

async function splitCommits(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await metric(page, 'Commits').click();
  await page.getByRole('button', { name: 'By repository' }).click();
}

const metric = (page: Page, name: string) =>
  page.getByRole('listbox', { name: 'Metrics' }).getByRole('option', { name: new RegExp(`^${name}`) });

const breakdownTable = (page: Page) => page.getByRole('table', { name: 'Repository breakdown' });

async function boxesOfChartAndTable(page: Page) {
  const chart = await page.locator('.chart').boundingBox();
  const table = await breakdownTable(page).boundingBox();
  return { chart: chart!, table: table! };
}

test('theSideTableSitsBesideTheStackedBarsAndBelowThemOnANarrowScreen', async ({ page }) => {
  await splitCommits(page);

  await expect(page.locator('.chart .stack-segment').last()).toHaveAttribute('stroke-dasharray', '4 3');
  const wide = await boxesOfChartAndTable(page);
  expect(wide.table.x).toBeGreaterThanOrEqual(wide.chart.x + wide.chart.width);
  await page.setViewportSize({ width: 700, height: 900 });
  await expect
    .poll(async () => {
      const { chart, table } = await boxesOfChartAndTable(page);
      return table.y - (chart.y + chart.height);
    })
    .toBeGreaterThanOrEqual(0);
});

test('theBreakdownStaysOnAcrossChartsAndZooms', async ({ page }) => {
  await splitCommits(page);

  await metric(page, 'Revert rate').click();
  await expect(breakdownTable(page)).toHaveCount(0);
  await metric(page, 'Commits').click();
  await expect(breakdownTable(page)).toBeVisible();
  const before = await shownRange(page).textContent();
  const periods = await page.locator('.chart .hover').count();
  await drag(page, periods - 4, periods - 1);

  await expect(shownRange(page)).not.toHaveText(before!);
  await expect(breakdownTable(page)).toBeVisible();
});

const fillOf = (band: Locator) => band.evaluate((element) => getComputedStyle(element).fill);

test('hoveringAPeriodShowsItInTheSideTableAndHighlightsItsColumn', async ({ page }) => {
  await splitCommits(page);
  const heading = breakdownTable(page).locator('thead th').first();
  const band = page.locator('.chart .hover').last();
  const unhovered = await fillOf(band);

  await band.hover();

  await expect(heading).not.toHaveText('Whole range');
  expect(await fillOf(band)).not.toBe(unhovered);
});

test('clickingARepositoryRowIsolatesItInEveryPeriod', async ({ page }) => {
  await splitCommits(page);
  const dimmed = page.locator('.chart .stack-segment[opacity]');
  const row = breakdownTable(page).getByRole('row', { name: new RegExp(lib.name) });
  await row.getByRole('cell').last().click();

  await expect(dimmed.first()).toBeVisible();
  await expect(page.locator(`.chart .stack-segment[opacity][data-segment$="${lib.name}"]`)).toHaveCount(0);
  await row.getByRole('cell').last().click();

  await expect(dimmed).toHaveCount(0);
});
