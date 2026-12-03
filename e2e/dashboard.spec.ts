import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/core/src/index.js';
import { expect, test } from './fixtures.js';
import { commentedPullRequests, earlierPullRequests, metricRow, openDashboard, recentPullRequests } from './pull-requests.js';

const GOODHARTS_LAW_URL = 'https://lawsofsoftwareengineering.com/laws/goodharts-law/';
const IN_PROGRESS_PERIOD = /^\d{4}-\d{2} \(in progress\)$/;

function stat(page: Page, label: string) {
  return page.getByRole('group', { name: label });
}

function hero(page: Page) {
  return page.locator('.hero');
}

function layer(page: Page, name: string) {
  return page.getByRole('group', { name: 'Chart layers' }).getByRole('button', { name });
}

test('railListsAllSixMetrics', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.getByRole('option')).toHaveText([/Review waiting time/, /Total review time/, /PRs merged/, /PR size/, /Comments/, /Reviewers/]);
});

test('firstMetricIsSelectedByDefault', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.getByRole('option', { selected: true })).toHaveText(/Review waiting time/);
});

test('railRowShowsTheHeadlineValue', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(metricRow(page, 'PR size')).toContainText('30');
});

test('selectingAMetricShowsItsDetailPane', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PR size');
  await expect(page.getByRole('option', { selected: true })).toHaveText(/PR size/);
});

async function selectPrSizeOfFivePullRequests(page: Page, data: { setPullRequests(pullRequests: FetchedPullRequest[]): Promise<void> }): Promise<void> {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await metricRow(page, 'PR size').click();
}

test('heroShowsTheMedianOfTheRange', async ({ page, data }) => {
  await selectPrSizeOfFivePullRequests(page, data);

  await expect(hero(page).locator('.range-value')).toHaveText('30');
});

test('stripShowsTheNinetiethPercentile', async ({ page, data }) => {
  await selectPrSizeOfFivePullRequests(page, data);

  await expect(stat(page, 'p90')).toContainText('50');
});

test('stripShowsTheNumberOfMergedPrs', async ({ page, data }) => {
  await selectPrSizeOfFivePullRequests(page, data);

  await expect(stat(page, 'Merged PRs (n)')).toContainText('5');
});

test('heroShowsTheTotalForPrsMerged', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await metricRow(page, 'PRs merged').click();

  await expect(hero(page).locator('.range-value')).toHaveText('5');
});

test('viewDataShowsExactValuesPerPeriod', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await metricRow(page, 'PR size').click();

  await page.getByRole('button', { name: 'View data' }).click();

  const lastRow = page.getByRole('table').getByRole('row').last();
  await expect(lastRow.getByRole('cell')).toHaveText([IN_PROGRESS_PERIOD, '5', '30', '50']);
});

test('viewDataShowsCountsForPrsMerged', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30]));
  await openDashboard(page);
  await metricRow(page, 'PRs merged').click();

  await page.getByRole('button', { name: 'View data' }).click();

  const lastRow = page.getByRole('table').getByRole('row').last();
  await expect(lastRow.getByRole('cell')).toHaveText([IN_PROGRESS_PERIOD, '3']);
});

test('viewDataTogglesBackToTheDetailPane', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);
  await page.getByRole('button', { name: 'View data' }).click();

  await page.getByRole('button', { name: 'Hide data' }).click();

  await expect(page.getByRole('table')).toBeHidden();
});

test('theHeroWordsTheChangeAgainstThePreviousRange', async ({ page, data }) => {
  await data.setPullRequests([...recentPullRequests([30, 30, 30, 30, 30]), ...earlierPullRequests([20, 20, 20, 20, 20])]);
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(hero(page)).toContainText('50% larger than the previous range');
});

test('changeIsHiddenWhenTheCurrentRangeIsALowSample', async ({ page, data }) => {
  await data.setPullRequests([...recentPullRequests([30, 30, 30]), ...earlierPullRequests([20, 20, 20, 20, 20])]);
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(hero(page)).not.toContainText('%');
});

test('p90IsHiddenAndTaggedForALowSample', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30]));
  await openDashboard(page);

  await metricRow(page, 'PR size').click();

  await expect(stat(page, 'p90')).toContainText('low sample');
});

test('emptyRangeSaysThereAreNoMergedPrs', async ({ page, data }) => {
  await data.setPullRequests([]);

  await openDashboard(page);

  await expect(page.getByText('No merged PRs in this range')).toBeVisible();
});

test('goodhartsLawLinkAppearsExactlyOnce', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.getByRole('link')).toHaveCount(1);
});

test('goodhartsLawLinkPointsToTheLawsOfSoftwareEngineering', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.getByRole('link', { name: 'Goodhart’s law' })).toHaveAttribute('href', GOODHARTS_LAW_URL);
});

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

test('railRowsCarryDecorativeSparklines', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.locator('[role="option"] svg[aria-hidden="true"]')).toHaveCount(6);
});

test('mergedPrsBarsAppearWhenShownAndTooltipShowsBothNAndTheCommentTotal', async ({ page, data }) => {
  await data.setPullRequests(commentedPullRequests([1, 2, 3, 4, 5]));
  await openDashboard(page);
  await metricRow(page, 'Comments').click();

  await layer(page, 'Merged PRs bars').click();

  await expect(page.locator('.chart .n-bar')).toHaveCount(1);
  await page.locator('.chart svg rect[fill="transparent"]').last().hover();
  await expect(page.getByRole('tooltip')).toContainText('n 5');
  await expect(page.getByRole('tooltip')).toContainText('Comments 15');
});

test('commentsViewDataShowsNAndTheCommentTotal', async ({ page, data }) => {
  await data.setPullRequests(commentedPullRequests([1, 2, 3, 4, 5]));
  await openDashboard(page);
  await metricRow(page, 'Comments').click();

  await page.getByRole('button', { name: 'View data' }).click();

  const lastRow = page.getByRole('table').getByRole('row').last();
  await expect(lastRow.getByRole('cell')).toHaveText([IN_PROGRESS_PERIOD, '5', '3', '5', '15']);
});

test('otherMetricsKeepPrCountBarsAndNoCommentTotal', async ({ page, data }) => {
  await data.setPullRequests(commentedPullRequests([1, 2, 3, 4, 5]));
  await openDashboard(page);
  await metricRow(page, 'PR size').click();

  await page.locator('.chart svg rect[fill="transparent"]').last().hover();

  await expect(page.getByRole('tooltip')).toContainText('n 5');
  await expect(page.getByRole('tooltip')).not.toContainText('Comments');
});

test('commentsShowsATotalStatisticAndLabelsItsBars', async ({ page, data }) => {
  await data.setPullRequests(commentedPullRequests([1, 2, 3, 4, 5]));
  await openDashboard(page);
  await metricRow(page, 'Comments').click();

  await layer(page, 'Comment total bars').click();

  await expect(stat(page, 'Total')).toContainText('15');
  await expect(page.locator('.chart .comment-bar')).toHaveCount(1);
  await expect(page.getByText('Bars: total comments')).toBeVisible();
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

test('theTopBarShowsTheRepositoryRangeAndCount', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  await expect(page.getByRole('banner')).toContainText('acme/app');
  await expect(page.getByRole('banner')).toContainText('5 merged PRs');
});

test('atPhoneWidthTheCardsSitUnderTheChartAndNothingScrollsSideways', async ({ page, data }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));

  await openDashboard(page);

  const chart = await page.locator('.chart').boundingBox();
  const card = await page.getByRole('option').first().boundingBox();
  expect(card?.y).toBeGreaterThan((chart?.y ?? 0) + (chart?.height ?? 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
