import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { heading, metricRow, selectedRow } from '#test/dom/rail.ts';
import { byGroup } from '#test/fake-source.ts';

function metric(name: string, position: number): DashboardMetric {
  return aDashboardMetric(presented(name, { position }));
}

const metrics = [metric('Third', 2), metric('First', 0), metric('Second', 1)];

async function mounted(shown = metrics) {
  return mountApp({ dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics: shown }) }) } });
}

async function focusedRow(name: string) {
  const user = await mounted();
  await user.click(metricRow(name));
  return user;
}

test('theRailListsEveryMetricInItsPosition', async () => {
  await mounted();

  expect(screen.getAllByRole('option').map((row) => row.querySelector('.card-name')?.textContent)).toEqual([
    'First',
    'Second',
    'Third',
  ]);
});

test('everyRailRowCarriesADecorativeSparkline', async () => {
  await mounted();

  const rows = screen.getAllByRole('option');

  expect(rows.map((row) => row.querySelectorAll('svg[aria-hidden="true"]').length)).toEqual([1, 1, 1]);
});

test('theRailIsASingleTabStop', async () => {
  await mounted();

  expect(screen.getAllByRole('option').map((row) => row.tabIndex)).toEqual([0, -1, -1]);
});

test('arrowUpMovesSelectionToThePreviousMetric', async () => {
  const user = await focusedRow('Third');

  await user.keyboard('{ArrowUp}');

  expect(selectedRow()).toBe(metricRow('Second'));
  expect(heading()).toBe('Second');
});

test('arrowUpDoesNotWrapAtTheFirstMetric', async () => {
  const user = await focusedRow('First');

  await user.keyboard('{ArrowUp}');

  expect(selectedRow()).toBe(metricRow('First'));
});

test('arrowDownDoesNotWrapAtTheLastMetric', async () => {
  const user = await focusedRow('Third');

  await user.keyboard('{ArrowDown}');

  expect(selectedRow()).toBe(metricRow('Third'));
});

test('endJumpsToTheLastMetric', async () => {
  const user = await focusedRow('First');

  await user.keyboard('{End}');

  expect(selectedRow()).toBe(metricRow('Third'));
});

test('homeJumpsToTheFirstMetric', async () => {
  const user = await focusedRow('Third');

  await user.keyboard('{Home}');

  expect(selectedRow()).toBe(metricRow('First'));
});

test('aRailRowIsNamedWithLowSampleWhenItApplies', async () => {
  const small = aDashboardMetric({
    ...presented('PR size'),
    singleValue: aSummary({ n: 3, values: { median: 20 }, lowSample: true }),
  });

  await mounted([small]);

  expect(screen.getByRole('option', { name: 'PR size, 20, trend · not enough periods, low sample' })).toBeDefined();
});
