import type { PullRequestMetricPanel, WeeklyHeatmapView } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

function viewOf(counts: number[]): WeeklyHeatmapView {
  return {
    weekdays: ['mon'],
    hours: [9, 10],
    partialHours: [],
    counts: [counts],
    outside: 0,
    total: 2,
    timeZone: 'UTC',
  };
}

const panels: PullRequestMetricPanel[] = [
  { kind: 'weekly-heatmap', heatmap: { merged: viewOf([0, 2]), readyForReview: viewOf([2, 0]) } },
];

const merges = aDashboardMetric({
  ...presented('prsMerged', { name: 'PRs merged' }),
  statistics: ['total'],
  panels,
});

const showing = () => mountDashboard({ metrics: [merges] });

const figure = () => screen.getByRole('figure', { name: 'Weekly heatmap' });

const filledCells = () => [...figure().querySelectorAll('.heatmap-cell:not(.blank)')];

const readyForReview = () => within(figure()).getByRole('button', { name: 'Ready for review' });

test('switchingToReadyForReviewPlacesThePrsAtTheHourTheyBecameReady', async () => {
  const user = await showing();

  await user.click(readyForReview());

  expect(readyForReview().getAttribute('aria-pressed')).toBe('true');
  expect(filledCells().map((cell) => cell.getAttribute('aria-label'))).toEqual([
    'Monday 09:00–09:59 · 2 PRs · 100% of shown',
  ]);
});

test('aCellTooltipShowsItsCountAndShare', async () => {
  const user = await showing();

  await user.hover(filledCells()[0]!);

  expect(screen.getByRole('tooltip').textContent).toBe('Monday 10:00–10:59 · 2 PRs · 100% of shown');
});
