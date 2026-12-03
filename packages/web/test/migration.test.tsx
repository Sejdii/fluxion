import type { Dashboard, DashboardMetric } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DataTable } from '../src/DataTable.js';
import { Detail } from '../src/Detail.js';
import { TopBar } from '../src/TopBar.js';
import { Rail } from '../src/Rail.js';
import { Strip } from '../src/Strip.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

const previousRange = { since: '2026-01-01', until: '2026-01-31' };
const skipReason = 'No comparison: the ranges include migration gap days, so their totals cover different numbers of days.';

const comments: DashboardMetric = {
  id: 'comments',
  rows: [
    { period: '2026-02', n: 10, values: { median: 2, p90: 4, total: 20 } },
    { period: '2026-03', n: 0, values: { median: null, p90: null, total: null }, partial: true, noCountedDays: true },
  ],
  trend: noTrend,
  tiles: {
    current: { n: 10, values: { median: 2, p90: 4, total: 20 }, partial: true },
    previous: { n: 10, values: { median: 1, p90: 2, total: 10 } },
    changes: { median: { percent: 100, current: 2, previous: 1 }, p90: { percent: 100, current: 4, previous: 2 }, total: { skipped: 'gapDaysInTotals' }, n: { skipped: 'gapDaysInTotals' } },
  },
};

function strip(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Strip metric={metric} previousRange={previousRange} lowSampleThreshold={5} />);
}

function dashboardWith(overrides: Partial<Dashboard>): Dashboard {
  return {
    period: 'monthly',
    range: { since: '2026-02-01', until: '2026-03-31' },
    previousRange,
    n: 10,
    fetchedAt: '2026-04-01T00:00:00Z',
    lowSampleThreshold: 5,
    dayPeriodMaxMonths: 12,
    repositories: ['team/web'],
    metrics: [comments],
    ...overrides,
  };
}

function detail(overrides: Partial<Dashboard>): string {
  return renderToStaticMarkup(<Detail dashboard={dashboardWith(overrides)} metric={comments} notice={null} />);
}

function topBar(overrides: Partial<Dashboard>): string {
  return renderToStaticMarkup(<TopBar dashboard={dashboardWith(overrides)} controls={null} onRefresh={() => undefined} />);
}

test('theChangeOfTotalsIsHiddenWithItsReason', () => {
  const markup = strip(comments);

  expect(markup.match(new RegExp(`aria-label="${skipReason}"`, 'g'))).toHaveLength(2);
});

test('theP90ChangeStaysAcrossAGap', () => {
  const markup = strip(comments);

  expect(markup).toContain('>100% more<span');
});

test('everyStatisticOfAPartialRangeSaysSo', () => {
  expect(strip(comments).match(/partial \(migration\)/g)).toHaveLength(3);
});

test('theRailSaysThatAValueIsPartial', () => {
  const markup = renderToStaticMarkup(<Rail metrics={[comments]} selectedId="comments" onSelect={() => undefined} loading={false} />);

  expect(markup).toContain('aria-label="Comments, 2, trend · not enough periods, partial (migration)"');
});

test('aPeriodWithNoCountedDaysShowsNoNumbersInTheDataTable', () => {
  const markup = renderToStaticMarkup(<DataTable metric={comments} />);

  expect(markup).toContain('<tr><td>2026-03 partial (migration)</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>');
});

test('theTopBarSaysThatAMigrationWasApplied', () => {
  const markup = topBar({ migration: { repositories: ['team/web'], treatedAsNew: [], notFound: [] } });

  expect(markup).toContain('migration applied: team/web');
});

test('repositoriesTreatedAsNewAreNamedInANotice', () => {
  const markup = detail({ migration: { repositories: [], treatedAsNew: ['team/api'], notFound: [] } });

  expect(markup).toContain('Treated as new, because not found on any former host: team/api');
});

test('formerRepositoriesThatWereNotFoundAreNamedInANotice', () => {
  const markup = detail({ migration: { repositories: ['team/web'], treatedAsNew: [], notFound: ['github.com/team/web'] } });

  expect(markup).toContain('Former repositories not found: github.com/team/web');
});

test('noMigrationIsClaimedWhenEveryRepositoryIsNew', () => {
  const markup = topBar({ migration: { repositories: [], treatedAsNew: ['team/api'], notFound: [] } });

  expect(markup).not.toContain('migration applied');
});

test('withoutAMigrationNothingIsSaidAboutOne', () => {
  expect(topBar({})).not.toContain('migration applied');
});
