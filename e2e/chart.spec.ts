import { expect, test } from '#e2e/fixtures.ts';
import { openDashboard, recentPullRequests } from '#e2e/pull-requests.ts';

function renderedScale(element: SVGGraphicsElement): number {
  return element.getBoundingClientRect().height / element.getBBox().height;
}

test('theChartTextIsNotScaledWithTheChart', async ({ page, data }) => {
  await data.setPullRequests(recentPullRequests([10, 20, 30, 40, 50]));
  await openDashboard(page);

  await page.setViewportSize({ width: 500, height: 800 });

  await expect.poll(() => page.locator('.chart .axis.y').last().evaluate(renderedScale)).toBeCloseTo(1, 1);
});
