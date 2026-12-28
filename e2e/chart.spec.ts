import type { Page } from '@playwright/test';
import { expect, test } from '#e2e/fixtures.ts';
import { metricRow, openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

function layer(page: Page, name: string) {
  return page.getByRole('group', { name: 'Chart layers' }).getByRole('button', { name });
}

test('chartMarksTheInProgressPeriodAndShowsATooltip', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await metricRow(page, 'PR size').click();

  await page.locator('.chart svg rect[fill="transparent"]').last().hover();

  await expect(page.getByRole('tooltip')).toContainText('in progress');
  await expect(page.getByRole('tooltip')).toContainText('n 5');
});

test('chartRendersForPrsMergedAsBars', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30]));
  await openDashboard(page);

  await metricRow(page, 'PRs merged').click();

  await expect(page.locator('.chart .count-bar')).toHaveCount(1);
});

test('chartLayersAreOffByDefault', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(layer(page, 'p90 band')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.chart .band')).toHaveCount(0);
});

test('showingTheP90BandSaysSoUnderTheChart', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await layer(page, 'p90 band').click();

  await expect(layer(page, 'p90 band')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Band: median to p90')).toBeVisible();
});

function renderedScale(element: SVGGraphicsElement): number {
  return element.getBoundingClientRect().height / element.getBBox().height;
}

test('theChartTextIsNotScaledWithTheChart', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await page.setViewportSize({ width: 500, height: 800 });

  await expect.poll(() => page.locator('.chart .axis.y').last().evaluate(renderedScale)).toBeCloseTo(1, 1);
});
