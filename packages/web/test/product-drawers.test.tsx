import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DataTable } from '#src/DataTable.tsx';
import { productOf } from '#src/no-product.ts';
import { CLOCK_DAY } from '#src/working-day.ts';
import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { GIT, PR } from '#test/builders/products.ts';

test('aDrawerOfOneProductIsChosenByKindWhenAnotherGroupIsOpen', () => {
  const product = productOf([PR, GIT], 'git');

  expect(Object.keys(product.metricPanels ?? {})).toContain('distribution');
  expect(Object.keys(product.views ?? {}).sort()).toEqual(['agentShare', 'commitShare', 'size']);
});

test('theDataTableOfPrSizeKeepsTheWordingOfMetricsInLines', () => {
  const rows = [aDashboardRow({ period: '2026-01', partial: true })];
  const metric = aDashboardMetric({ id: 'prSize', unit: 'lines', rows });

  const table = renderToStaticMarkup(<DataTable product={PR} metric={metric} day={CLOCK_DAY} />);

  expect(table).toContain('<th>Commits</th>');
  expect(table).toContain('2026-01 partial period');
});
