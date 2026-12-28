import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DataTable } from '#src/DataTable.tsx';
import { CLOCK_DAY } from '#src/working-day.ts';
import { ON_GIT } from '#test/builders/products.ts';

export function dataTable(metric: ComponentProps<typeof DataTable>['metric']): string {
  return renderToStaticMarkup(<DataTable {...ON_GIT} metric={metric} day={CLOCK_DAY} />);
}
