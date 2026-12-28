import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { comments, merged, size } from '#test/dom/monthly-metrics.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

async function viewingData(metric: typeof size) {
  const user = await mountDashboard({ metrics: [metric] });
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
