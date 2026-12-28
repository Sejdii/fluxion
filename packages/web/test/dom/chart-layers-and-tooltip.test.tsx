import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aSummary } from '#test/builders/summary.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const current = { period: '2026-10', n: 5, inProgress: true as const };

const size = aDashboardMetric({ rows: [aDashboardRow({ ...current, values: { median: 30, p90: 50 } })] });

const comments = aDashboardMetric({
  statistics: ['median', 'p90', 'total'],
  rows: [aDashboardRow({ ...current, values: { median: 3, p90: 5, total: 15 } })],
  singleValue: aSummary({ values: { median: 3, p90: 5, total: 15 } }),
});

async function mounted(metric: DashboardMetric) {
  return mountApp({ dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics: [metric] }) }) } });
}

const layer = (name: string) =>
  within(screen.getByRole('group', { name: 'Chart layers' })).getByRole('button', { name });

async function tooltipOfTheLastPeriod(user: Awaited<ReturnType<typeof mounted>>) {
  await user.hover([...document.querySelectorAll('.chart svg rect[fill="transparent"]')].at(-1)!);
  return screen.getByRole('tooltip').textContent;
}

test('theTooltipMarksThePeriodInProgressAndShowsN', async () => {
  const user = await mounted(size);

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).toContain('in progress');
  expect(tooltip).toContain('n 5');
});

test('theTooltipOfAMetricWithoutATotalHasNoCommentTotal', async () => {
  const user = await mounted(size);

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).not.toContain('Comments');
});

test('showingTheP90BandSaysSoUnderTheChart', async () => {
  const user = await mounted(size);

  await user.click(layer('p90 band'));

  expect(layer('p90 band').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Band: median to p90')).toBeDefined();
});

test('mergedPrsBarsAppearWhenShownAndTheTooltipShowsNAndTheCommentTotal', async () => {
  const user = await mounted(comments);

  await user.click(layer('Merged PRs bars'));
  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(document.querySelectorAll('.chart .n-bar')).toHaveLength(1);
  expect(tooltip).toContain('n 5');
  expect(tooltip).toContain('Comments 15');
});

test('commentTotalBarsAreLabelledBesideTheTotalStatistic', async () => {
  const user = await mounted(comments);

  await user.click(layer('Comment total bars'));

  expect(screen.getByRole('group', { name: 'Total' }).textContent).toContain('15');
  expect(document.querySelectorAll('.chart .comment-bar')).toHaveLength(1);
  expect(screen.getByText('Bars: total comments')).toBeDefined();
});
