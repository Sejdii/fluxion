import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { DashboardSource } from '#src/dashboard-state.ts';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { focusTheChart } from '#test/dom/chart-cursor.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { pending } from '#test/dom/pending.ts';
import { selectedRow } from '#test/dom/rail.ts';
import { byGroup } from '#test/fake-source.ts';

const rows = ['2026-11', '2026-12'].map((period) => aDashboardRow({ period }));
const metrics = [aDashboardMetric({ id: 'prsMerged', rows })];

type OnProgress = NonNullable<Parameters<DashboardSource['result']>[3]>['onProgress'];
type Result = ReturnType<typeof aDashboard>;

async function zoomedByKeyboard(zoomed: (onProgress: OnProgress) => Promise<Result>) {
  const result = async (query: GroupQuery, onProgress: OnProgress) =>
    query.fitPeriod ? zoomed(onProgress) : aDashboard({ metrics });
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: (query, _refresh, options) => result(query, options?.onProgress) }) },
  });
  focusTheChart();
  await user.keyboard('{Shift>}{ArrowLeft}{/Shift}{Enter}');
  return user;
}

test('aFailedLoadFocusesRetry', async () => {
  await zoomedByKeyboard(async () => {
    throw new Error('No connection');
  });

  const retry = await screen.findByRole('button', { name: 'Retry' });

  expect(document.activeElement).toBe(retry);
});

test('aCancelledLoadFocusesLoad', async () => {
  const user = await zoomedByKeyboard((onProgress) => {
    onProgress?.({ fetchedMonths: 1, totalMonths: 2 });
    return pending<Result>().promise;
  });

  await user.click(await screen.findByRole('button', { name: 'Cancel' }));

  expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Load / }));
});

test('aRangeWithNothingToDrawFocusesTheSelectedMetric', async () => {
  await zoomedByKeyboard(async () => aDashboard({ metrics, n: 0 }));

  await screen.findByText(/^No .* in this range/);

  expect(document.activeElement).toBe(selectedRow());
});
