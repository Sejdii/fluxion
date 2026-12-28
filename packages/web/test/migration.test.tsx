import type { Dashboard, MigrationFacts } from '@fluxion/pull-requests';
import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CLOCK_DAY } from '#src/working-day.ts';
import { DataTable } from '#src/DataTable.tsx';
import { Detail } from '#src/Detail.tsx';
import { TopBar } from '#src/TopBar.tsx';
import { Rail } from '#src/Rail.tsx';
import { Strip } from '#src/Strip.tsx';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { PR } from '#test/builders/products.ts';

const comments = aDashboardMetric({
  ...presented('comments', { name: 'Comments' }),
  statistics: ['median', 'p90', 'total'],
  rows: [
    aDashboardRow({ period: '2026-02', values: { median: 2, p90: 4, total: 20 } }),
    aDashboardRow({
      period: '2026-03',
      n: 0,
      values: {},
      partial: true,
      migrationGap: true,
      noCountedDays: true,
    }),
  ],
  singleValue: aSummary({ n: 10, values: { median: 2, p90: 4, total: 20 }, partial: true }),
});

function strip(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Strip product={PR} metric={metric} day={CLOCK_DAY} />);
}

function dashboardWith(overrides: Partial<Dashboard>): Dashboard {
  return aDashboard({
    range: { since: '2026-02-01', until: '2026-03-31' },
    fetchedAt: '2026-04-01T00:00:00Z',
    repositories: ['team/web'],
    metrics: [comments],
    ...overrides,
  });
}

function migratedWith(migration: MigrationFacts): Partial<Dashboard> {
  return { panels: [{ kind: 'migration', migration }] };
}

function detail(overrides: Partial<Dashboard>): string {
  return renderToStaticMarkup(
    <Detail product={PR} noun="merged PRs" dashboard={dashboardWith(overrides)} metric={comments} />,
  );
}

function topBar(overrides: Partial<Dashboard>): string {
  return renderToStaticMarkup(
    <TopBar
      product={PR}
      dashboard={dashboardWith(overrides)}
      noun="merged PRs"
      controls={null}
      onRefresh={() => undefined}
    />,
  );
}

test('everyStatisticOfAPartialRangeSaysSo', () => {
  expect(strip(comments).match(/partial \(migration\)/g)).toHaveLength(3);
});

test('theRailSaysThatAValueIsPartial', () => {
  const markup = renderToStaticMarkup(
    <Rail
      product={PR}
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
  const markup = renderToStaticMarkup(<DataTable product={PR} metric={comments} day={CLOCK_DAY} />);

  expect(markup).toContain('<tr><td>2026-03 partial (migration)</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>');
});

test('theTopBarSaysThatAMigrationWasApplied', () => {
  const markup = topBar(migratedWith({ repositories: ['team/web'], treatedAsNew: [], notFound: [] }));

  expect(markup).toContain('migration applied: team/web');
});

test('repositoriesTreatedAsNewAreNamedInANotice', () => {
  const markup = detail(migratedWith({ repositories: [], treatedAsNew: ['team/api'], notFound: [] }));

  expect(markup).toContain('Treated as new, because not found on any former host: team/api');
});

test('formerRepositoriesThatWereNotFoundAreNamedInANotice', () => {
  const markup = detail(
    migratedWith({ repositories: ['team/web'], treatedAsNew: [], notFound: ['github.com/team/web'] }),
  );

  expect(markup).toContain('Former repositories not found: github.com/team/web');
});

test('noMigrationIsClaimedWhenEveryRepositoryIsNew', () => {
  const markup = topBar(migratedWith({ repositories: [], treatedAsNew: ['team/api'], notFound: [] }));

  expect(markup).not.toContain('migration applied');
});

test('withoutAMigrationNothingIsSaidAboutOne', () => {
  expect(topBar({})).not.toContain('migration applied');
});

test('aPeriodCutOffByTheRangeIsNotBlamedOnAMigration', () => {
  const metric = aDashboardMetric({ ...comments, rows: [aDashboardRow({ period: '2026-02', partial: true })] });

  const markup = renderToStaticMarkup(<DataTable product={PR} metric={metric} day={CLOCK_DAY} />);

  expect(markup).toContain('<td>2026-02 partial period</td>');
});

test('aMigrationGapInPrSizeIsBlamedOnTheMigration', () => {
  const rows = [aDashboardRow({ period: '2026-03', partial: true, migrationGap: true })];
  const metric = aDashboardMetric({ id: 'prSize', unit: 'lines', rows });

  const markup = renderToStaticMarkup(<DataTable product={PR} metric={metric} day={CLOCK_DAY} />);

  expect(markup).toContain('<td>2026-03 partial (migration)</td>');
});
