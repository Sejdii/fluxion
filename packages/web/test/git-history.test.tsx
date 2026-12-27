import type { MetricChart, MetricPresentation, NoticePanel } from '@fluxion/insight';
import type { GitDashboard, GitDashboardMetric } from '@fluxion/git-history';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.tsx';
import { Rail } from '../src/Rail.tsx';
import { DataTable } from '../src/DataTable.tsx';
import { railMetricsOf } from '../src/metrics.ts';
import { CLOCK_DAY } from '../src/working-day.ts';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from './builders/git-dashboard.ts';
import { presented } from './builders/presentation.ts';
import { aSummary } from './builders/summary.ts';
import { aTrend } from './builders/trend.ts';

const LINES: MetricChart = {
  title: 'Lines changed',
  dimensions: [
    { label: 'Lines', options: ['Changed', 'Added', 'Deleted'] },
    { label: 'Statistic', options: ['Total', 'Daily rate'] },
  ],
  ids: ['linesChanged', 'linesChangedPerDay', 'linesAdded', 'linesAddedPerDay', 'linesDeleted', 'linesDeletedPerDay'],
};

const COMMITS: MetricChart = {
  title: 'Commits',
  dimensions: [{ label: 'Statistic', options: ['Total', 'Daily rate'] }],
  ids: ['commits', 'commitsPerDay'],
};

const FACTS: Record<string, Partial<MetricPresentation>> = {
  linesChanged: { name: 'Lines changed' },
  linesAdded: { position: 1 },
  linesDeleted: { position: 2 },
  commits: { name: 'Commits', position: 3, preference: 'higher' },
  linesChangedPerDay: { name: 'Daily rate of lines changed', position: 4 },
  linesAddedPerDay: { position: 5 },
  linesDeletedPerDay: { position: 6 },
  commitsPerDay: { name: 'Daily rate of commits', position: 7, preference: 'higher' },
  revertRate: { name: 'Revert rate', position: 8 },
};

function charted(id: string) {
  const chart = [LINES, COMMITS].find(({ ids }) => ids.includes(id));
  return { ...presented(id, FACTS[id]), ...(chart ? { chart } : {}) };
}

function metric(id: string, unit: string, total: number, extra: Partial<GitDashboardMetric> = {}): GitDashboardMetric {
  const rows = PAIRS.map(([period, value]) => aGitDashboardRow({ period, values: { total: value } }));
  return aGitDashboardMetric({
    ...charted(id),
    unit,
    rows,
    singleValue: aSummary({ n: 6, values: { total } }),
    ...extra,
  });
}

const PAIRS: [string, number][] = [
  ['2026-03', 17],
  ['2026-04', 5],
];

const metrics = [
  metric('linesChanged', 'lines', 22),
  metric('linesAdded', 'lines', 16),
  metric('linesDeleted', 'lines', 6),
  metric('commits', 'commits', 22),
  metric('linesChangedPerDay', 'lines/day', 2.2),
  metric('linesAddedPerDay', 'lines/day', 1.6),
  metric('linesDeletedPerDay', 'lines/day', 0.6),
  metric('commitsPerDay', 'commits/day', 0.4),
];

const git = aGitDashboard({
  range: { since: '2026-03-01', until: '2026-04-30' },
  n: 6,
  fetchedAt: '2026-05-20T10:00:00.000Z',
  metrics,
});

function draw(overrides: Partial<GitDashboard> = {}, shown = 'linesChanged'): string {
  const dashboard = { ...git, ...overrides };
  const selected = dashboard.metrics.find(({ id }) => id === shown) ?? dashboard.metrics[0];
  if (!selected) throw new Error('No such metric');
  return renderToStaticMarkup(<Detail noun="commits" dashboard={dashboard} metric={selected} />);
}

function notice(tone: NoticePanel['tone'], text: string): NoticePanel {
  return { kind: 'notice', tone, text };
}

function rail(chosen: Record<string, string> = {}): string {
  return renderToStaticMarkup(
    <Rail
      metrics={railMetricsOf([...metrics].reverse(), chosen)}
      selectedId="linesChanged"
      onSelect={() => undefined}
      loading={false}
      placeholders={7}
      day={CLOCK_DAY}
    />,
  );
}

function cardNamesOf(markup: string): (string | undefined)[] {
  return [...markup.matchAll(/class="card-name">([^<]+)</g)].map((match) => match[1]);
}

function pressedOf(markup: string, group: string): (string | undefined)[] {
  const buttons = new RegExp(`role="group" aria-label="${group}">(.*?)</div>`).exec(markup)?.[1] ?? '';
  return [...buttons.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)</g)].map(
    ([, pressed, label]) => `${label}${pressed === 'true' ? '*' : ''}`,
  );
}

test('theRailListsOneChartForLinesChangedAndOneForCommits', () => {
  expect(cardNamesOf(rail())).toEqual(['Lines changed', 'Commits']);
});

test('aRailCardShowsTheValueOfTheChosenSwitches', () => {
  const markup = rail({ 'Lines changed': 'linesAddedPerDay' });

  expect(markup).toContain('<span class="card-value num">1.6</span>');
  expect(markup).toContain('added, daily rate');
});

test('linesChangedSwitchesBetweenChangedAddedDeletedAndTheDailyRate', () => {
  const markup = draw({}, 'linesAddedPerDay');

  expect(markup).toContain('<h1>Lines changed</h1>');
  expect(pressedOf(markup, 'Lines')).toEqual(['Changed', 'Added*', 'Deleted']);
  expect(pressedOf(markup, 'Statistic')).toEqual(['Total', 'Daily rate*']);
});

test('commitsSwitchesOnlyBetweenTheTotalAndTheDailyRate', () => {
  const markup = draw({}, 'commits');

  expect(markup).toContain('<h1>Commits</h1>');
  expect(markup).not.toContain('aria-label="Lines"');
  expect(pressedOf(markup, 'Statistic')).toEqual(['Total*', 'Daily rate']);
});

test('commitsAndTheirDailyRateAreDrawnAsTheirOwnCharts', () => {
  expect(draw({}, 'commits')).toContain('Commits per period');
  expect(draw({}, 'commitsPerDay')).toContain('Daily rate of commits per period');
});

function toneOfARise(id: string): string {
  const rising = aTrend({
    verdict: 'rising',
    first: { periods: ['2026-03'], value: 5 },
    last: { periods: ['2026-04'], value: 7 },
  });
  return draw({ metrics: [metric(id, 'commits', 1, { trend: rising })] }, id);
}

test('aRiseInCommitsAndInTheirDailyRateIsShownAsGood', () => {
  expect(toneOfARise('commits')).toContain('stage tone-good');
  expect(toneOfARise('commitsPerDay')).toContain('stage tone-good');
});

test('aRiseInLinesIsShownAsNeutral', () => {
  expect(toneOfARise('linesChanged')).toContain('stage tone-neutral');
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
  const markup = draw({}, 'linesChangedPerDay');

  expect(markup).toContain('Daily rate of lines changed per period');
  expect(markup).toContain('<span class="range-value num">2.2</span>');
});

test('aRangeWithoutCommitsShowsTheGroupsOwnMessage', () => {
  expect(draw({ n: 0 })).toContain('No commits in this range');
  expect(draw({ n: 0, emptyMessage: 'Nothing here' })).toContain('Nothing here');
});

test('aPeriodInProgressIsMarkedInTheDataTableRows', () => {
  const rows = [aGitDashboardRow({ period: '2026-05', n: 0, values: { total: 0 }, inProgress: true })];

  expect(draw({ metrics: [metric('linesChanged', 'lines', 0, { rows })] })).toContain('in progress');
});

test('aPartialPeriodIsLabelledAsAPartialPeriodNotAMigration', () => {
  const rows = [aGitDashboardRow({ period: '2026-03', n: 1, values: { total: 5 }, partial: true })];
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
    aGitDashboardRow({ period: '2026-03', values: { total: 2 } }),
    aGitDashboardRow({ period: '2026-04', n: 0, values: { total: null }, noCountedDays: true }),
  ];

  expect(draw({ metrics: [metric('linesChangedPerDay', 'lines/day', 2, { rows })] })).toContain('Daily rate');
});

test('aPartialPeriodOfCommitsIsNotCalledAMigration', () => {
  const rows = [aGitDashboardRow({ period: '2026-03', n: 1, values: { total: 1 }, partial: true })];
  const markup = draw({ metrics: [metric('commits', 'commits', 1, { rows })] }, 'commits');

  expect(markup).toContain('Shaded: partial period');
  expect(markup).not.toContain('migration');
});

test('theDataTableOfTheDailyRateOfCommitsCarriesTheRate', () => {
  const rows = [aGitDashboardRow({ period: '2026-03', n: 3, values: { total: 0.1 } })];
  const table = renderToStaticMarkup(
    <DataTable metric={metric('commitsPerDay', 'commits/day', 0.1, { rows })} day={CLOCK_DAY} />,
  );

  expect(table).toContain('<th>Commits</th><th>Daily rate of commits</th>');
  expect(table).toContain('<td>3</td><td>0.1</td>');
});

test('theDataTableOfCommitsShowsTheCountOnce', () => {
  const table = renderToStaticMarkup(<DataTable metric={metric('commits', 'commits', 22)} day={CLOCK_DAY} />);

  expect(table.match(/<th>/g)).toHaveLength(2);
});

test('aSmallDailyRateOfCommitsIsNotShownAsZero', () => {
  const markup = draw({ metrics: [metric('commitsPerDay', 'commits/day', 1 / 22)] }, 'commitsPerDay');

  expect(markup).toContain('<span class="range-value num">0.05</span>');
});

function revertRate(): GitDashboardMetric {
  const rows = [
    aGitDashboardRow({ period: '2026-03', n: 125, values: { share: 3.2 }, detail: '4 of 125 commits' }),
    aGitDashboardRow({ period: '2026-04', n: 0, values: { share: null } }),
  ];
  const view = { kind: 'commitShare' as const, countLabel: 'Revert commits', valueLabel: 'Rate' };
  return aGitDashboardMetric({
    ...charted('revertRate'),
    unit: 'share',
    view,
    rows,
    singleValue: aSummary({ n: 125, values: { share: 3.2 }, detail: '4 of 125 commits' }),
  });
}

test('theRevertRateIsShownAsAPercentageWithItsCounts', () => {
  const markup = draw({ metrics: [revertRate()] }, 'revertRate');

  expect(markup).toContain('Revert rate');
  expect(markup).toContain('<span class="range-value num">3.2%</span>');
  expect(markup).toContain('4 of 125 commits');
});

test('theDataTableOfTheRevertRateShowsAGapForAPeriodWithoutCommits', () => {
  const table = renderToStaticMarkup(<DataTable metric={revertRate()} day={CLOCK_DAY} />);

  expect(table).toContain('<td>2026-03</td><td>125</td><td>3.2%</td><td>4 of 125 commits</td>');
  expect(table).toContain('<td>2026-04</td><td>0</td><td>—</td><td>—</td>');
});

test('aShareMetricOfPullRequestsIsNotDrawnAsTheRevertRate', () => {
  const commented = { ...metric('commentedPrs', 'share', 50), singleValue: aSummary({ n: 4, values: { share: 50 } }) };
  const table = renderToStaticMarkup(<DataTable metric={commented} day={CLOCK_DAY} />);

  expect(table).not.toContain('Revert commits');
});
