import type { Dashboard, PullRequestMetricPanel } from '@fluxion/pull-requests';
import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CLOCK_DAY } from '#src/working-day.ts';
import { DataTable } from '#src/DataTable.tsx';
import { Detail } from '#src/Detail.tsx';
import { Rail } from '#src/Rail.tsx';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';
import { PR } from '#test/builders/products.ts';

const waiting = aDashboardMetric({
  ...presented('reviewWaitingTime', {
    name: 'Review waiting time',
    help: 'median, ready for review → first response',
  }),
  unit: 'hours',
  rows: [aDashboardRow({ period: '2026-10', n: 40, values: { median: 20, p90: 40 } })],
  trend: aTrend(),
  singleValue: aSummary({ n: 40, values: { median: 20, p90: 40 } }),
});

const comments = aDashboardMetric({
  ...presented('comments', { name: 'Comments' }),
  statistics: ['median', 'p90', 'total'],
  rows: [aDashboardRow({ period: '2026-10', values: { median: 2, p90: 4, total: 20 } })],
  trend: aTrend(),
  singleValue: aSummary({ values: { median: 2, p90: 4, total: 20 } }),
});

const lowSampleWaiting = aDashboardMetric({
  ...waiting,
  singleValue: aSummary({ n: 3, values: { median: 1, p90: 1 }, lowSample: true }),
});

function detail(metric: DashboardMetric, overrides: Partial<Dashboard> = {}): string {
  const dashboard = aDashboard({
    range: { since: '2026-10-23', until: '2026-11-22' },
    n: 40,
    fetchedAt: '2026-11-22T10:00:00Z',
    metrics: [metric],
    ...overrides,
  });
  return renderToStaticMarkup(<Detail product={PR} noun="merged PRs" dashboard={dashboard} metric={metric} />);
}

function statText(markup: string, label: string): string {
  const group =
    new RegExp(`<div role="group" aria-label="${label.replace(/[()]/g, '\\$&')}"[^>]*>(.*?)</div>`).exec(markup)?.[1] ??
    '';
  return group
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rail(metric: DashboardMetric): string {
  return renderToStaticMarkup(
    <Rail
      product={PR}
      metrics={[metric]}
      selectedId={metric.id}
      onSelect={() => undefined}
      loading={false}
      placeholders={7}
      day={CLOCK_DAY}
    />,
  );
}

test('theHeroShowsTheHeadlineValueOfTheRange', () => {
  expect(detail(waiting)).toContain('<span class="range-value num">20h</span>');
});

test('theHeroShowsTheHelpLineOfTheMetric', () => {
  expect(detail(waiting)).toContain('median, ready for review → first response');
});

test('theHeroComparesNothingWithAPreviousRange', () => {
  const markup = detail(waiting);

  expect(markup).not.toContain('previous range');
  expect(markup).not.toContain('%');
});

test('theHeroSaysWorkingHoursWhenAWorkScheduleIsSet', () => {
  const markup = detail(waiting, { workSchedule: { days: ['mon'], start: '09:00', end: '17:00', timeZone: 'UTC' } });

  expect(markup).toContain('working hours');
});

test('theStripDoesNotRepeatTheMedian', () => {
  expect(detail(waiting)).not.toContain('aria-label="Median"');
});

test('theStripShowsP90AsAPlainValue', () => {
  expect(statText(detail(waiting), 'p90')).toBe('p90 40h');
});

test('theStripShowsMergedPrsAsAPlainValue', () => {
  expect(statText(detail(waiting), 'Merged PRs (n)')).toBe('Merged PRs (n) 40');
});

test('theStripShowsTheCommentTotalAsAPlainValue', () => {
  expect(statText(detail(comments), 'Total')).toBe('Total 20');
});

test('theP90StatisticKeepsItsLowSampleNote', () => {
  expect(statText(detail(lowSampleWaiting), 'p90')).toBe('p90 1.0h low sample');
});

test('theRailKeepsTheLowSampleNote', () => {
  expect(rail(lowSampleWaiting)).toContain('<span class="card-note">low sample</span>');
});

test('theRailShowsNoNoteForAnOrdinarySample', () => {
  expect(rail(waiting)).not.toContain('card-note');
});

const tally = { agent: 2, judged: 8, unjudged: 1 };
const agentTally: PullRequestMetricPanel = { kind: 'agent-tally', periods: { '2026-10': tally }, range: tally };

const agentShare = aDashboardMetric({
  ...presented('anyShare', { name: 'Any share' }),
  view: { kind: 'agentShare' },
  unit: 'share',
  statistics: ['share'],
  rows: [aDashboardRow({ period: '2026-10', n: 8, values: { share: 25 } })],
  trend: aTrend(),
  singleValue: aSummary({ n: 8, values: { share: 25 } }),
  panels: [agentTally],
});

test('anAgentShareViewShowsItsAgentCounts', () => {
  const markup = detail(agentShare);

  expect(statText(markup, 'Agent PRs')).toBe('Agent PRs 2');
  expect(statText(markup, 'Merged PRs judged')).toBe('Merged PRs judged 8');
  expect(statText(markup, 'Not judged')).toBe('Not judged 1 commit authors unknown');
});

test('aTotalMetricWithNoValueIsStillDrawnAsATotal', () => {
  const unmeasured = aDashboardMetric({
    statistics: ['total'],
    rows: [aDashboardRow({ period: '2026-10', n: 0, values: {}, noCountedDays: true })],
    singleValue: aSummary({ n: 0, values: {}, noCountedDays: true }),
  });

  const table = renderToStaticMarkup(<DataTable product={PR} metric={unmeasured} day={CLOCK_DAY} />);

  expect(table).not.toContain('<th>Median</th>');
  expect(detail(unmeasured)).not.toContain('aria-label="p90"');
});

test('anAgentShareThatCannotBeCalculatedIsADashInTheTable', () => {
  const unjudged = { ...agentShare, rows: [aDashboardRow({ period: '2026-10', n: 0, values: {} })] };

  const table = renderToStaticMarkup(<DataTable product={PR} metric={unjudged} day={CLOCK_DAY} />);

  expect(table).toContain('<td>2026-10</td><td>0</td><td>2</td><td>—</td>');
});

test('aDistributionWithoutAMedianOrP90HasNoMarkers', () => {
  const panels: PullRequestMetricPanel[] = [
    { kind: 'distribution', distribution: { n: 0, bins: [{ lower: 0, count: 0 }] } },
  ];
  const empty = aDashboardMetric({ ...waiting, singleValue: aSummary({ n: 0, values: {} }), panels });

  const markup = detail(empty);

  expect(markup).toContain('Distribution over the range');
  expect(markup).not.toContain('bin-marker');
});

function openEndedDistribution(): string {
  const bins = [
    { lower: 0, upper: 24, count: 1 },
    { lower: 24, count: 9 },
  ];
  const panels: PullRequestMetricPanel[] = [{ kind: 'distribution', distribution: { n: 10, bins } }];
  return detail(aDashboardMetric({ ...waiting, singleValue: aSummary({ values: { median: 48 } }), panels }));
}

test('theLastDistributionBinHasNoUpperEdge', () => {
  expect(openEndedDistribution()).toContain('&gt;1d');
});

test('aMarkerInTheOpenEndedDistributionBinNamesItsValue', () => {
  expect(openEndedDistribution()).toContain('median 2.0d');
});

function reviewTimeBySizeWithAnEmptyBin(): string {
  const measured = { median: 2, p90: 4 };
  const bins = [
    { lower: 0, upper: 50, n: 0, waiting: {}, total: {}, lowSample: true as const },
    { lower: 50, n: 6, waiting: measured, total: measured },
  ];
  const panels: PullRequestMetricPanel[] = [{ kind: 'review-time-by-size', bySize: { n: 6, bins } }];
  return detail(aDashboardMetric({ ...waiting, panels }));
}

test('anEmptySizeBinDrawsNoBar', () => {
  expect(reviewTimeBySizeWithAnEmptyBin()).not.toContain('aria-label="&lt;50 lines');
});

test('theLastSizeBinHasNoUpperEdge', () => {
  expect(reviewTimeBySizeWithAnEmptyBin()).toContain('aria-label="50+ lines');
});
