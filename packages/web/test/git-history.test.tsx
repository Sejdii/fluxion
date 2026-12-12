import type { GitDashboard, GitDashboardMetric, Panel } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.js';
import { Rail } from '../src/Rail.js';
import { inRailOrder } from '../src/metrics.js';
import { CLOCK_DAY } from '../src/working-day.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

function metric(id: string, unit: string, total: number, extra: Partial<GitDashboardMetric> = {}): GitDashboardMetric {
  const rows = PAIRS.map(([period, value]) => ({ period, n: 3, values: { total: value } }));
  return { id, unit, rows, singleValue: { n: 6, values: { total } }, trend: noTrend, ...extra };
}

const PAIRS: [string, number][] = [
  ['2026-03', 17],
  ['2026-04', 5],
];

const metrics = [
  metric('linesChanged', 'lines', 22),
  metric('linesAdded', 'lines', 16),
  metric('linesDeleted', 'lines', 6),
  metric('linesChangedPerDay', 'lines/day', 2.2),
  metric('linesAddedPerDay', 'lines/day', 1.6),
  metric('linesDeletedPerDay', 'lines/day', 0.6),
];

const git: GitDashboard = {
  period: 'monthly',
  range: { since: '2026-03-01', until: '2026-04-30' },
  n: 6,
  fetchedAt: '2026-05-20T10:00:00.000Z',
  dayPeriodMaxMonths: 12,
  repositories: ['acme/app'],
  metrics,
  panels: [],
  emptyMessage: 'No commits in this range',
};

function draw(overrides: Partial<GitDashboard> = {}, shown = 0): string {
  const dashboard = { ...git, ...overrides };
  const selected = dashboard.metrics[shown];
  if (!selected) throw new Error('No such metric');
  return renderToStaticMarkup(<Detail dashboard={dashboard} metric={selected} />);
}

function notice(tone: Panel['tone'], text: string): Panel {
  return { kind: 'notice', tone, text };
}

test('theRailListsTheSixMetricsNamedLikeTheOtherMetrics', () => {
  const markup = renderToStaticMarkup(
    <Rail
      metrics={inRailOrder(metrics)}
      selectedId="linesChanged"
      onSelect={() => undefined}
      loading={false}
      day={CLOCK_DAY}
    />,
  );

  const names = [...markup.matchAll(/Lines (?:changed|added|deleted)|Daily rate of lines \w+/g)].map((m) => m[0]);
  expect(names).toEqual(expect.arrayContaining(['Lines changed', 'Lines added', 'Lines deleted']));
  expect(markup).toContain('Daily rate of lines changed');
  expect(markup).toContain('Daily rate of lines added');
  expect(markup).toContain('Daily rate of lines deleted');
});

test('thePartAndStatisticButtonsAreGone', () => {
  const markup = draw();

  expect(markup).not.toMatch(/aria-label="Lines"|aria-label="Statistic"/);
  expect(markup).not.toMatch(/>(Changed|Added|Deleted|Total|Per day)</);
});

test('theLinesAreDrawnAsBarsWithTheSingleValueOfTheChosenMetric', () => {
  const markup = draw();

  expect(markup).toContain('class="count-bar');
  expect(markup).toContain('Lines changed per period');
  expect(markup).toContain('<span class="range-value num">22</span>');
});

test('noMedianP90DistributionOrLowSampleControlsAreShown', () => {
  expect(draw()).not.toMatch(/median|p90|low sample(?!s)|distribution/i);
});

test('aDailyRateMetricShowsItsRateWithOneDecimal', () => {
  const markup = draw({}, 3);

  expect(markup).toContain('Daily rate of lines changed per period');
  expect(markup).toContain('<span class="range-value num">2.2</span>');
});

test('aRangeWithoutCommitsShowsTheGroupsOwnMessage', () => {
  expect(draw({ n: 0 })).toContain('No commits in this range');
  expect(draw({ n: 0, emptyMessage: 'Nothing here' })).toContain('Nothing here');
});

test('aPeriodInProgressIsMarkedInTheDataTableRows', () => {
  const rows = [{ period: '2026-05', n: 0, values: { total: 0 }, inProgress: true as const }];

  expect(draw({ metrics: [metric('linesChanged', 'lines', 0, { rows })] })).toContain('in progress');
});

test('aPartialPeriodIsLabelledAsAPartialPeriodNotAMigration', () => {
  const rows = [{ period: '2026-03', n: 1, values: { total: 5 }, partial: true as const }];
  const markup = draw({ metrics: [metric('linesChanged', 'lines', 5, { rows })] });

  expect(markup).toContain('Shaded: partial period');
  expect(markup).not.toContain('migration');
});

test('aShallowCloneNoticeIsDrawnAsAWarning', () => {
  const text = 'acme/app is a shallow clone: history before 2026-03-10 is incomplete';
  const markup = draw({ panels: [notice('warning', text)] });

  expect(markup).toContain('notice notice-warning');
  expect(markup).toContain(text);
});

test('aNoDailyRateNoticeIsDrawnAsAnInfoNote', () => {
  const text = 'No working days in this range, so there is no daily rate';
  const markup = draw({ panels: [notice('info', text)] });

  expect(markup).toContain('notice notice-info');
  expect(markup).toContain(text);
});

test('noNoticeAppearsWithoutPanels', () => {
  expect(draw()).not.toContain('class="notice');
});

test('aPeriodWithoutAValueIsAGapNotAZero', () => {
  const rows = [
    { period: '2026-03', n: 3, values: { total: 2 } },
    { period: '2026-04', n: 0, values: { total: null }, noCountedDays: true as const },
  ];

  expect(draw({ metrics: [metric('linesChangedPerDay', 'lines/day', 2, { rows })] })).toContain('Daily rate');
});
