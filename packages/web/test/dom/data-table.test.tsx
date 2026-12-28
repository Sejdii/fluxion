import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const current = { period: '2026-10', n: 5, inProgress: true as const };

const size = aDashboardMetric({ rows: [aDashboardRow({ ...current, values: { median: 30, p90: 50 } })] });

const merged = aDashboardMetric({
  statistics: ['total'],
  unit: 'PRs',
  rows: [aDashboardRow({ ...current, values: { total: 5 } })],
});

const comments = aDashboardMetric({
  statistics: ['median', 'p90', 'total'],
  rows: [aDashboardRow({ ...current, values: { median: 3, p90: 5, total: 15 } })],
});

async function viewingData(metric: typeof size) {
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics: [metric] }) }) },
  });
  await user.click(screen.getByRole('button', { name: 'View data' }));
  return user;
}

function lastRowCells(): (string | null)[] {
  const row = within(screen.getByRole('table')).getAllByRole('row').at(-1)!;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
}

test('viewDataShowsExactValuesPerPeriod', async () => {
  await viewingData(size);

  expect(lastRowCells()).toEqual(['2026-10 (in progress)', '5', '30', '50']);
});

test('viewDataShowsOnlyCountsForATotalOfPrs', async () => {
  await viewingData(merged);

  expect(lastRowCells()).toEqual(['2026-10 (in progress)', '5']);
});

test('viewDataShowsNAndTheCommentTotal', async () => {
  await viewingData(comments);

  expect(lastRowCells()).toEqual(['2026-10 (in progress)', '5', '3', '5', '15']);
});

test('viewDataTogglesBackToTheDetailPane', async () => {
  const user = await viewingData(size);

  await user.click(screen.getByRole('button', { name: 'Hide data' }));

  expect(screen.queryByRole('table')).toBeNull();
});
