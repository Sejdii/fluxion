import type { GitDashboard, GitDashboardPart } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Detail } from '../src/Detail.js';
import { GitHistory, metricOf } from '../src/GitHistory.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

function part(total: number, rows: [string, number][], extra: Partial<GitDashboardPart> = {}): GitDashboardPart {
  return {
    id: 'linesChanged',
    unit: 'lines',
    rows: rows.map(([period, value]) => ({ period, n: 3, values: { total: value } })),
    singleValue: { n: 6, values: { total } },
    trend: noTrend,
    perDay: {
      id: 'linesChanged',
      unit: 'lines/day',
      rows: rows.map(([period, value]) => ({ period, n: 3, values: { perDay: value / 10 } })),
      singleValue: { n: 6, values: { perDay: total / 10 } },
      trend: noTrend,
    },
    ...extra,
  };
}

const git: GitDashboard = {
  period: 'monthly',
  range: { since: '2026-03-01', until: '2026-04-30' },
  n: 6,
  fetchedAt: '2026-05-20T10:00:00.000Z',
  dayPeriodMaxMonths: 12,
  repositories: ['acme/app'],
  shallowNotes: [],
  parts: {
    changed: part(22, [
      ['2026-03', 17],
      ['2026-04', 5],
    ]),
    added: part(16, [
      ['2026-03', 15],
      ['2026-04', 1],
    ]),
    deleted: part(6, [
      ['2026-03', 2],
      ['2026-04', 4],
    ]),
  },
};

function draw(overrides: Partial<GitDashboard> = {}): string {
  return renderToStaticMarkup(<GitHistory git={{ ...git, ...overrides }} />);
}

test('threeButtonsChooseWhatTheBarsShowAndChangedIsPressedFirst', () => {
  const markup = draw();

  expect(
    [...markup.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>(Changed|Added|Deleted)</g)].map((m) =>
      m.slice(1),
    ),
  ).toEqual([
    ['true', 'Changed'],
    ['false', 'Added'],
    ['false', 'Deleted'],
  ]);
});

test('theLinesAreDrawnAsBarsWithTheSingleValueOfTheActivePart', () => {
  const markup = draw();

  expect(markup).toContain('class="count-bar');
  expect(markup).toContain('Lines changed per period');
  expect(markup).toContain('<span class="range-value num">22</span>');
});

test('noMedianP90DistributionOrLowSampleControlsAreShown', () => {
  const markup = draw();

  expect(markup).not.toMatch(/median|p90|low sample(?!s)|distribution/i);
});

test('eachPartCarriesItsOwnBarsAndSingleValueSoSwitchingNeedsNoRequest', () => {
  expect(metricOf(git, 'added')).toMatchObject({ id: 'linesAdded', singleValue: { values: { total: 16 } } });
  expect(metricOf(git, 'deleted').rows.map((row) => row.values['total'])).toEqual([2, 4]);
  expect(metricOf(git, 'changed').id).toBe('linesChanged');
});

test('aRangeWithoutCommitsSaysSo', () => {
  expect(draw({ n: 0 })).toContain('No commits in this range');
});

test('aPeriodInProgressIsMarkedInTheDataTableRows', () => {
  const rows = [{ period: '2026-05', n: 0, values: { total: 0 }, inProgress: true as const }];
  const markup = draw({ parts: { ...git.parts, changed: part(0, [], { rows }) } });

  expect(markup).toContain('in progress');
});

test('aPartialPeriodIsLabelledAsAPartialPeriodNotAMigration', () => {
  const rows = [{ period: '2026-03', n: 1, values: { total: 5 }, partial: true as const }];
  const markup = draw({ parts: { ...git.parts, changed: part(5, [], { rows }) } });

  expect(markup).toContain('Shaded: partial period');
  expect(markup).not.toContain('migration');
});

test('aShallowCloneIsNotedWithItsRepositoryAndOldestCommitDate', () => {
  const markup = draw({
    shallowNotes: [
      {
        repository: 'acme/app',
        oldestCommit: '2026-03-10',
        text: 'acme/app is a shallow clone: history before 2026-03-10 is incomplete',
      },
    ],
  });

  expect(markup).toContain('aria-label="Shallow clones"');
  expect(markup).toContain('acme/app is a shallow clone');
  expect(markup).toContain('2026-03-10');
});

test('noNoteAppearsWhenNoRepositoryIsShallow', () => {
  expect(draw()).not.toContain('Shallow clones');
});

test('aTotalAndPerDayToggleSitsNextToThePartButtonsWithTotalPressedFirst', () => {
  const markup = draw();

  expect(
    [...markup.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>(Total|Per day)</g)].map((m) => m.slice(1)),
  ).toEqual([
    ['true', 'Total'],
    ['false', 'Per day'],
  ]);
  expect(markup).toContain('<span class="range-value num">22</span>');
});

test('thePerDayStatisticShowsTheRateOfThePartWithOneDecimal', () => {
  const metric = metricOf(git, 'changed', 'perDay');
  const markup = renderToStaticMarkup(<Detail dashboard={git} metric={metric} />);

  expect(metric).toMatchObject({ id: 'linesChangedPerDay', unit: 'lines/day' });
  expect(markup).toContain('Daily rate of lines changed per period');
  expect(markup).toContain('<span class="range-value num">2.2</span>');
  expect(metricOf(git, 'added', 'perDay').singleValue.values['total']).toBe(1.6);
});

test('aPeriodWithoutAValueIsAGapNotAZero', () => {
  const rows = [
    { period: '2026-03', n: 3, values: { perDay: 2 } },
    { period: '2026-04', n: 0, values: { perDay: null }, noCountedDays: true as const },
  ];
  const changed = part(22, [], { perDay: { ...git.parts.changed.perDay, rows } });
  const dashboard = { ...git, parts: { ...git.parts, changed } };
  const metric = metricOf(dashboard, 'changed', 'perDay');

  expect(metric.rows.map((row) => row.values['total'])).toEqual([2, null]);
  expect(metric.rows[1]).toMatchObject({ noCountedDays: true });
});
