import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { comments, size } from '#test/dom/monthly-metrics.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

const layer = (name: string) =>
  within(screen.getByRole('group', { name: 'Chart layers' })).getByRole('button', { name });

async function tooltipOfTheLastPeriod(user: Awaited<ReturnType<typeof mountDashboard>>) {
  await user.hover([...document.querySelectorAll('.chart svg rect[fill="transparent"]')].at(-1)!);
  return screen.getByRole('tooltip').textContent;
}

test('theTooltipMarksThePeriodInProgress', async () => {
  const user = await mountDashboard({ metrics: [size] });

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).toContain('in progress');
});

test('theTooltipShowsTheNumberOfPrsInThePeriod', async () => {
  const user = await mountDashboard({ metrics: [size] });

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).toContain('n 5');
});

test('theTooltipOfAMetricWithoutATotalHasNoCommentTotal', async () => {
  const user = await mountDashboard({ metrics: [size] });

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).not.toContain('Comments');
});

test('showingTheP90BandSaysSoUnderTheChart', async () => {
  const user = await mountDashboard({ metrics: [size] });

  await user.click(layer('p90 band'));

  expect(layer('p90 band').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Band: median to p90')).toBeDefined();
});

test('mergedPrsBarsAppearWhenShown', async () => {
  const user = await mountDashboard({ metrics: [comments] });

  await user.click(layer('Merged PRs bars'));

  expect(document.querySelectorAll('.chart .n-bar')).toHaveLength(1);
});

test('theTooltipOfAMetricWithATotalShowsTheCommentTotal', async () => {
  const user = await mountDashboard({ metrics: [comments] });

  const tooltip = await tooltipOfTheLastPeriod(user);

  expect(tooltip).toContain('Comments 15');
});

test('commentTotalBarsAreLabelledBesideTheTotalStatistic', async () => {
  const user = await mountDashboard({ metrics: [comments] });

  await user.click(layer('Comment total bars'));

  expect(screen.getByRole('group', { name: 'Total' }).textContent).toContain('15');
  expect(document.querySelectorAll('.chart .comment-bar')).toHaveLength(1);
  expect(screen.getByText('Bars: total comments')).toBeDefined();
});
