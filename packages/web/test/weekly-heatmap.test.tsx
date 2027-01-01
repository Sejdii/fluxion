import type { GroupMetric as DashboardMetric } from '@fluxion/insight';
import type { WeeklyHeatmapView, PullRequestMetricPanel } from '@fluxion/pull-requests';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '#src/Detail.tsx';
import { WeeklyHeatmapFigure } from '@fluxion/pull-requests/web';
import type { Moment } from '@fluxion/pull-requests/web';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { aGitDashboard, aGitDashboardMetric } from '#test/builders/git-dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { aTrend } from '#test/builders/trend.ts';
import { GIT, PR } from '#test/builders/products.ts';

function view(overrides: Partial<WeeklyHeatmapView> = {}): WeeklyHeatmapView {
  return {
    weekdays: ['mon', 'tue'],
    hours: [9, 10, 11],
    partialHours: [],
    counts: [
      [0, 3, 1],
      [2, 0, 0],
    ],
    outside: 0,
    total: 6,
    timeZone: 'UTC',
    ...overrides,
  };
}

const merged = view();
const readyForReview = view({
  counts: [
    [5, 0, 0],
    [0, 0, 1],
  ],
});

function figure(moment: Moment, overrides: { merged?: WeeklyHeatmapView } = {}): string {
  return renderToStaticMarkup(
    <WeeklyHeatmapFigure
      heatmap={{ merged: overrides.merged ?? merged, readyForReview }}
      moment={moment}
      onMoment={() => undefined}
    />,
  );
}

function cellLabels(markup: string): string[] {
  return [...markup.matchAll(/class="heatmap-cell[^"]*"[^>]*aria-label="([^"]*)"/g)].map((match) => match[1] ?? '');
}

function texts(markup: string, className: string): string[] {
  return [...markup.matchAll(new RegExp(`<(\\w+) class="${className}"[^>]*>(.*?)</\\1>`, 'g'))].map((match) =>
    (match[2] ?? '').replace(/<[^>]*>/g, '').trim(),
  );
}

test('theMergedViewShowsTheCountOfEachCell', () => {
  expect(cellLabels(figure('merged'))).toEqual([
    'Monday 09:00–09:59 · 0 PRs · 0% of shown',
    'Monday 10:00–10:59 · 3 PRs · 50% of shown',
    'Monday 11:00–11:59 · 1 PR · 17% of shown',
    'Tuesday 09:00–09:59 · 2 PRs · 33% of shown',
    'Tuesday 10:00–10:59 · 0 PRs · 0% of shown',
    'Tuesday 11:00–11:59 · 0 PRs · 0% of shown',
  ]);
});

test('switchingToReadyForReviewShowsItsCounts', () => {
  expect(cellLabels(figure('readyForReview')).filter((label) => !label.includes(' 0 PRs'))).toEqual([
    'Monday 09:00–09:59 · 5 PRs · 83% of shown',
    'Tuesday 11:00–11:59 · 1 PR · 17% of shown',
  ]);
});

test('theSwitchMarksTheShownMoment', () => {
  expect(figure('readyForReview')).toMatch(/aria-pressed="true"[^>]*>Ready for review</);
});

test('aCellWithNoPrsIsBlank', () => {
  expect(figure('merged')).toMatch(/class="heatmap-cell blank"[^>]*aria-label="Monday 09:00/);
});

test('aCellWithPrsIsColoured', () => {
  expect(figure('merged')).toMatch(/class="heatmap-cell" style="background:[^"]+"[^>]*aria-label="Monday 10:00/);
});

test('theHighestCellTakesTheFullAccentColour', () => {
  expect(figure('merged')).toMatch(
    /style="background:color-mix\(in oklab, var\(--accent\) 100%[^"]*"[^>]*Monday 10:00/,
  );
});

test('aPartialHourIsMarked', () => {
  const markup = figure('merged', { merged: view({ partialHours: [9] }) });

  expect(texts(markup, 'heatmap-hour partial')).toEqual(['09']);
});

test('eachHourHasItsTotal', () => {
  expect(texts(figure('merged'), 'heatmap-hour-total')).toEqual(['2', '3', '1']);
});

test('eachDayHasItsTotal', () => {
  expect(texts(figure('merged'), 'heatmap-day-total')).toEqual(['4', '2']);
});

test('thePeakBoxNamesTheBusiestHourOfTheWeekDayAndHourOfTheDay', () => {
  expect(texts(figure('merged'), 'heatmap-peak-line')).toEqual([
    'Mon 10:00busiest hour of the week · 3 PRs · 50%',
    'Mondaybusiest day · 4 PRs · 67%',
    '10:00busiest hour of the day · 3 PRs · 50%',
  ]);
});

test('thePeakBoxSaysSoWhenNoMergedPrFellInWorkingHours', () => {
  const markup = figure('merged', {
    merged: view({
      counts: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      outside: 6,
    }),
  });

  expect(texts(markup, 'heatmap-peak-empty')).toEqual(['No merged PRs in working hours.']);
});

test('theLineUnderTheGridCountsThePrsOutsideWorkingHours', () => {
  const markup = figure('merged', { merged: view({ outside: 4, total: 10 }) });

  expect(texts(markup, 'heatmap-outside muted')).toEqual([
    '4 of 10 merged PRs were outside working hours and are not shown.',
  ]);
});

test('withOutsideHoursTheLineCountsThePrsInsideJobHours', () => {
  const markup = figure('merged', { merged: view({ outside: 4, total: 10, outsideHours: true }) });

  expect(texts(markup, 'heatmap-outside muted')).toEqual([
    '4 of 10 merged PRs were inside job hours and are not shown.',
  ]);
});

test('withOutsideHoursThePeakBoxSaysNoMergedPrFellOutsideJobHours', () => {
  const markup = figure('merged', {
    merged: view({
      counts: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      outside: 6,
      outsideHours: true,
    }),
  });

  expect(texts(markup, 'heatmap-peak-empty')).toEqual(['No merged PRs outside job hours.']);
});

test('withOutsideHoursThePartialHoursAreExplainedAsPartlyJobHours', () => {
  const markup = figure('merged', { merged: view({ partialHours: [9], outsideHours: true }) });

  expect(texts(markup, 'heatmap-outside muted')).toEqual([
    'All 6 merged PRs are shown. Dotted hours are partly job hours on work days.',
  ]);
});

test('theLineUnderTheGridSaysAllPrsAreShownWhenNoneWereOutside', () => {
  expect(texts(figure('merged'), 'heatmap-outside muted')).toEqual(['All 6 merged PRs are shown.']);
});

test('theSubtitleNamesTheTimeZoneAndSaysOnlyMergedPrsAreCounted', () => {
  const markup = figure('merged', { merged: view({ timeZone: 'Europe/Warsaw' }) });

  expect(texts(markup, 'muted heatmap-subtitle')).toEqual([
    'Merged PRs only, by when they were merged · totals over the range · Europe/Warsaw',
  ]);
});

test('theLegendRunsFromOneToTheHighestCell', () => {
  expect(texts(figure('readyForReview'), 'heatmap-legend muted')).toEqual(['1  5 PRs · empty cell = 0']);
});

const waiting = aDashboardMetric({
  ...presented('reviewWaitingTime', { name: 'Review waiting time' }),
  unit: 'hours',
  rows: [aDashboardRow({ period: '2026-10', n: 6, values: { median: 2, p90: 4 } })],
  trend: aTrend(),
  singleValue: aSummary({ n: 6, values: { median: 2, p90: 4 } }),
});

const weeklyPanel: PullRequestMetricPanel = { kind: 'weekly-heatmap', heatmap: { merged, readyForReview } };

const merges = aDashboardMetric({
  ...presented('prsMerged', { name: 'PRs merged' }),
  statistics: ['total'],
  rows: [aDashboardRow({ period: '2026-10', n: 6, values: { total: 6 } })],
  trend: aTrend(),
  singleValue: aSummary({ n: 6, values: { total: 6 } }),
  panels: [weeklyPanel],
});

function detail(metric: DashboardMetric, n = 6): string {
  const dashboard = aDashboard({
    range: { since: '2026-10-01', until: '2026-10-31' },
    n,
    fetchedAt: '2026-11-01T10:00:00Z',
    metrics: [merges, waiting],
  });
  return renderToStaticMarkup(<Detail product={PR} noun="merged PRs" dashboard={dashboard} metric={metric} />);
}

test('aMetricWithAWeeklyHeatmapShowsItBelowTheMetric', () => {
  expect(detail(merges)).toContain('aria-label="Weekly heatmap"');
});

test('anotherPullRequestMetricShowsNoWeeklyHeatmap', () => {
  expect(detail(waiting)).not.toContain('aria-label="Weekly heatmap"');
});

test('aRangeWithNoMergedPrsShowsNoWeeklyHeatmap', () => {
  expect(detail(merges, 0)).not.toContain('aria-label="Weekly heatmap"');
});

test('theGitHistoryGroupHasNoWeeklyHeatmap', () => {
  const metric = aGitDashboardMetric({ ...presented('linesChanged'), unit: 'lines' });
  const git = aGitDashboard({
    range: { since: '2026-10-01', until: '2026-10-31' },
    n: 6,
    fetchedAt: '2026-11-01T10:00:00Z',
    metrics: [metric],
  });

  expect(
    renderToStaticMarkup(<Detail product={GIT} noun="merged PRs" dashboard={git} metric={metric} />),
  ).not.toContain('Weekly heatmap');
});
