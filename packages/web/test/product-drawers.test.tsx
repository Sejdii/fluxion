import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DataTable } from '../src/DataTable.js';
import { productOf } from '../src/no-product.js';
import { CLOCK_DAY } from '../src/working-day.js';
import { aDashboardMetric, aDashboardRow } from './builders/dashboard.js';
import { GIT, PR } from './builders/products.js';

test('aDrawerOfOneProductIsChosenByKindWhenAnotherGroupIsOpen', () => {
  const product = productOf([PR, GIT], 'git');

  expect(Object.keys(product.metricPanels ?? {})).toContain('distribution');
  expect(Object.keys(product.views ?? {}).sort()).toEqual(['agentShare', 'commitShare']);
});

test('theDataTableOfPrSizeKeepsTheWordingOfMetricsInLines', () => {
  const rows = [aDashboardRow({ period: '2026-01', partial: true })];
  const metric = aDashboardMetric({ id: 'prSize', unit: 'lines', rows });

  const table = renderToStaticMarkup(<DataTable product={PR} metric={metric} day={CLOCK_DAY} />);

  expect(table).toContain('<th>Commits</th>');
  expect(table).toContain('2026-01 partial period');
});
