import type { Dashboard, DashboardMetric } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CLOCK_DAY } from '../src/working-day.js';
import { DataTable } from '../src/DataTable.js';
import { Detail } from '../src/Detail.js';
import { TopBar } from '../src/TopBar.js';
import { Rail } from '../src/Rail.js';
import { Strip } from '../src/Strip.js';
import { presented } from './presented.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

const comments: DashboardMetric = {
  ...presented('comments', { name: 'Comments' }),
  rows: [
    { period: '2026-02', since: '2026-02-01', until: '2026-02-28', n: 10, values: { median: 2, p90: 4, total: 20 } },
    {
      period: '2026-03',
      since: '2026-03-01',
      until: '2026-03-28',
      n: 0,
      values: { median: null, p90: null, total: null },
      partial: true,
      noCountedDays: true,
    },
  ],
  trend: noTrend,
  singleValue: { n: 10, values: { median: 2, p90: 4, total: 20 }, partial: true },
};

function strip(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Strip metric={metric} day={CLOCK_DAY} />);
}

function dashboardWith(overrides: Partial<Dashboard>): Dashboard {
  return {
    period: 'monthly',
    range: { since: '2026-02-01', until: '2026-03-31' },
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
  return renderToStaticMarkup(<Detail dashboard={dashboardWith(overrides)} metric={comments} />);
}

function topBar(overrides: Partial<Dashboard>): string {
  return renderToStaticMarkup(
    <TopBar
      dashboard={dashboardWith(overrides)}
      controls={null}
      onRefresh={() => undefined}
      onStorage={() => undefined}
    />,
  );
}

test('everyStatisticOfAPartialRangeSaysSo', () => {
  expect(strip(comments).match(/partial \(migration\)/g)).toHaveLength(3);
});

test('theRailSaysThatAValueIsPartial', () => {
  const markup = renderToStaticMarkup(
    <Rail
      metrics={[comments]}
      selectedId="comments"
      onSelect={() => undefined}
      loading={false}
      placeholders={7}
      day={CLOCK_DAY}
    />,
  );

  expect(markup).toContain('aria-label="Comments, 2, trend · not enough periods, partial (migration)"');
});

test('aPeriodWithNoCountedDaysShowsNoNumbersInTheDataTable', () => {
  const markup = renderToStaticMarkup(<DataTable metric={comments} day={CLOCK_DAY} />);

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
  const markup = detail({
    migration: { repositories: ['team/web'], treatedAsNew: [], notFound: ['github.com/team/web'] },
  });

  expect(markup).toContain('Former repositories not found: github.com/team/web');
});

test('noMigrationIsClaimedWhenEveryRepositoryIsNew', () => {
  const markup = topBar({ migration: { repositories: [], treatedAsNew: ['team/api'], notFound: [] } });

  expect(markup).not.toContain('migration applied');
});

test('withoutAMigrationNothingIsSaidAboutOne', () => {
  expect(topBar({})).not.toContain('migration applied');
});
