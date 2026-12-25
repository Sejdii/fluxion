import type { Dashboard, DashboardMetric, MetricPresentation, QueryPeriod, Trend } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CLOCK_DAY } from '../src/working-day.js';
import { Detail } from '../src/Detail.js';
import { Rail } from '../src/Rail.js';
import { presented } from './presented.js';

const layers = { smoothed: [], steps: [] };
const firstMonths = { periods: ['2026-01', '2026-02', '2026-03'], value: 14 };
const lastMonths = { periods: ['2026-10', '2026-11', '2026-12'], value: 8.7 };

const faster: Trend = { verdict: 'falling', percent: -38, first: firstMonths, last: lastMonths, ...layers };

const SLOWER: Partial<MetricPresentation> = { preference: 'lower', words: ['slower', 'faster'] };

const FACTS: Record<string, Partial<MetricPresentation>> = {
  totalReviewTime: { name: 'Total review time', ...SLOWER },
  reviewWaitingTime: { name: 'Review waiting time', ...SLOWER },
  prsMerged: { preference: 'higher' },
  prSize: { words: ['larger', 'smaller'] },
};

function metric(id: string, trend: Trend): DashboardMetric {
  return {
    ...presented(id, FACTS[id]),
    unit: 'hours',
    rows: [],
    trend,
    singleValue: { n: 40, values: { median: 20, p90: 40 } },
  };
}

function detail(shown: DashboardMetric, period: QueryPeriod = 'monthly'): string {
  const dashboard: Dashboard = {
    period,
    range: { since: '2026-01-01', until: '2026-12-31' },
    n: 40,
    fetchedAt: '2026-12-31T10:00:00Z',
    lowSampleThreshold: 5,
    dayPeriodMaxMonths: 12,
    repositories: ['acme/app'],
    metrics: [shown],
  };
  return renderToStaticMarkup(<Detail dashboard={dashboard} metric={shown} />);
}

function card(shown: DashboardMetric): string {
  return renderToStaticMarkup(
    <Rail
      metrics={[shown]}
      selectedId={shown.id}
      onSelect={() => undefined}
      loading={false}
      placeholders={7}
      day={CLOCK_DAY}
    />,
  );
}

test('theHeroLeadsWithTheWordedTrend', () => {
  expect(detail(metric('totalReviewTime', faster))).toContain('<div class="big num trend-verdict">↘ 38% faster</div>');
});

test('theHeroNamesTheEndsTheTrendCompares', () => {
  expect(detail(metric('totalReviewTime', faster))).toContain('first 3 months <b>14h</b> → last 3 months <b>8.7h</b>');
});

test('endsWithLeftOutPeriodsAreCalledCounted', () => {
  const gappy: Trend = { ...faster, first: { periods: ['2026-01', '2026-03', '2026-04'], value: 14 } };
  const shown = {
    ...metric('totalReviewTime', gappy),
    rows: ['2026-01', '2026-02', '2026-03', '2026-04'].map((period) => ({
      period,
      since: `${period}-01`,
      until: `${period}-28`,
      n: 5,
      values: { median: 1 },
    })),
  };

  expect(detail(shown)).toContain('first 3 counted months');
});

test('weeksAreNamedInTheEnds', () => {
  expect(detail(metric('totalReviewTime', faster), 'weekly')).toContain('first 3 weeks');
});

test('aBetterTrendTonesTheStage', () => {
  expect(detail(metric('totalReviewTime', faster))).toContain('class="stage tone-good"');
});

test('aRiseInMergedPullRequestsIsGood', () => {
  const more: Trend = { ...faster, verdict: 'rising', percent: 25 };

  expect(detail(metric('prsMerged', more))).toContain('class="stage tone-good"');
});

test('aTrendOfAMetricWithoutAPreferenceIsNeutral', () => {
  const larger: Trend = { ...faster, verdict: 'rising', percent: 50 };

  expect(detail(metric('prSize', larger))).toContain('↗ 50% larger');
});

test('aRiseFromZeroIsWordedWithoutAPercent', () => {
  const fromZero: Trend = { ...faster, verdict: 'rising', percent: null, first: { ...firstMonths, value: 0 } };

  expect(detail(metric('comments', fromZero))).toContain('↗ more, up from 0');
});

test('aSteadyTrendSaysWhy', () => {
  const steady: Trend = { ...faster, verdict: 'steady', percent: 4 };

  expect(detail(metric('totalReviewTime', steady))).toMatch(/→ steady<.*The ends differ by less than 10%/);
});

test('aTrendThatIsNotClearSaysWhy', () => {
  const unclear: Trend = { ...faster, verdict: 'noClearTrend', percent: 40 };

  expect(detail(metric('totalReviewTime', unclear))).toMatch(
    /~ no clear trend<.*The periods in between move too unevenly to call it a trend/,
  );
});

test('notEnoughPeriodsSaysHowManyATrendNeeds', () => {
  const tooFew: Trend = { verdict: 'notEnoughPeriods', usable: 4, needed: 6, ...layers };

  expect(detail(metric('totalReviewTime', tooFew))).toMatch(
    /not enough periods<.*A trend needs at least 6 usable periods; this range has 4\. Periods in progress, low samples and partial totals are left out\./,
  );
});

test('theRangeValueStaysInTheHero', () => {
  expect(detail(metric('totalReviewTime', faster))).toContain('<span class="range-value num">20h</span>');
});

test('theCardShowsTheTrendInItsTone', () => {
  expect(card(metric('totalReviewTime', faster))).toContain('<span class="card-trend change-good">↘ 38% faster</span>');
});

test('theCardIsTonedByItsTrend', () => {
  expect(card(metric('totalReviewTime', faster))).toContain('class="card selected tone-good"');
});

test('theCardIsNamedWithItsTrend', () => {
  expect(card(metric('totalReviewTime', faster))).toContain('aria-label="Total review time, 20h, trend ↘ 38% faster"');
});

test('theChartDrawsTheTrendOfTheShownMetric', () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({
    period: `2026-${String(index + 1).padStart(2, '0')}`,
    since: `2026-${String(index + 1).padStart(2, '0')}-01`,
    until: `2026-${String(index + 1).padStart(2, '0')}-28`,
    n: 5,
    values: { median: 14 - index / 2, p90: 20 },
  }));

  const markup = detail({ ...metric('totalReviewTime', faster), rows });

  expect(markup).toMatch(/class="trend-zone-label"[^>]*>first 3 months<.*class="trend-zone-label"[^>]*>last 3 months</);
});
