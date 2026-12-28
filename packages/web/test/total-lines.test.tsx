import type { GitDashboardMetric } from '@fluxion/git-history';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '#src/Detail.tsx';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { dataTable } from '#test/builders/git-table.tsx';
import { presented } from '#test/builders/presentation.ts';
import { ON_GIT } from '#test/builders/products.ts';
import { aSummary } from '#test/builders/summary.ts';

function totalLines(): GitDashboardMetric {
  const rows = [
    aGitDashboardRow({ period: '2026-03', n: 2, values: { total: 1200, change: 1200 } }),
    aGitDashboardRow({ period: '2026-04', n: 0, values: { total: 1200, change: 0 } }),
  ];
  const view = { kind: 'size' as const, changeLabel: 'Net change' };
  return aGitDashboardMetric({
    ...presented('totalLines', { name: 'Total lines' }),
    unit: 'lines',
    view,
    rows,
    singleValue: aSummary({ n: 2, values: { total: 1200, change: -34 } }),
  });
}

function draw(n: number): string {
  const metric = totalLines();
  const dashboard = aGitDashboard({ n, metrics: [metric] });
  return renderToStaticMarkup(<Detail {...ON_GIT} noun="commits" dashboard={dashboard} metric={metric} />);
}

test('totalLinesShowsTheSizeAtTheEndOfTheRangeWithItsNetChange', () => {
  const markup = draw(2);

  expect(markup).toContain('<span class="range-value num">1,200</span>');
  expect(markup).toContain('at the end of the range');
  expect(markup).toContain('aria-label="Net change"');
  expect(markup).toContain('<span class="stat-value num">-34</span>');
});

test('totalLinesHasNoSwitches', () => {
  expect(draw(2)).not.toContain('class="switches"');
});

test('totalLinesIsDrawnInARangeWithoutCommits', () => {
  const markup = draw(0);

  expect(markup).toContain('Total lines per period');
  expect(markup).not.toContain('No commits in this range');
});

test('theDataTableOfTotalLinesShowsTheSizeAndTheSignedNetChange', () => {
  const table = dataTable(totalLines());

  expect(table).toContain('<td>2026-03</td><td>2</td><td>1,200</td><td>+1,200</td>');
  expect(table).toContain('<td>2026-04</td><td>0</td><td>1,200</td><td>0</td>');
});

test('totalLinesWithoutASizeIsNotDrawnInARangeWithoutCommits', () => {
  const rows = [aGitDashboardRow({ period: '2026-03', n: 0, values: {} })];
  const metric = { ...totalLines(), rows, singleValue: aSummary({ n: 0, values: {} }) };
  const dashboard = aGitDashboard({ n: 0, metrics: [metric] });

  const markup = renderToStaticMarkup(<Detail {...ON_GIT} noun="commits" dashboard={dashboard} metric={metric} />);

  expect(markup).toContain('No commits in this range');
});

test('aPeriodWithoutASizeIsADashInTheDataTable', () => {
  const rows = [aGitDashboardRow({ period: '2026-02', n: 0, values: {} })];

  const table = dataTable({ ...totalLines(), rows });

  expect(table).toContain('<td>2026-02</td><td>0</td><td>—</td><td>—</td>');
});
