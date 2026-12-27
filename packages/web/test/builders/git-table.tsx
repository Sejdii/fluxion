import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DataTable } from '../../src/DataTable.js';
import { CLOCK_DAY } from '../../src/working-day.js';
import { ON_GIT } from './products.js';

export function dataTable(metric: ComponentProps<typeof DataTable>['metric']): string {
  return renderToStaticMarkup(<DataTable {...ON_GIT} metric={metric} day={CLOCK_DAY} />);
}
