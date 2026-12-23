import type { CommentedPrs, CommentedPrsRow } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { CommentedPrsFigure } from '../src/CommentedPrs.js';
import { CLOCK_DAY } from '../src/working-day.js';

function row(period: string, commented: number, n: number, extra: Partial<CommentedPrsRow> = {}): CommentedPrsRow {
  return {
    period,
    n,
    commented,
    values: { share: n === 0 ? null : Math.round((commented / n) * 1000) / 10 },
    ...extra,
  };
}

function panelOf(rows: CommentedPrsRow[]): CommentedPrs {
  return {
    kind: 'commentedShare',
    presentation: { preference: 'neutral', words: ['more', 'fewer'] },
    rows,
    singleValue: { n: 12, commented: 9, values: { share: 75 } },
    trend: { verdict: 'notEnoughPeriods', usable: 1, needed: 6, smoothed: [], steps: [] },
  };
}

function figure(rows: CommentedPrsRow[]): string {
  return renderToStaticMarkup(<CommentedPrsFigure panel={panelOf(rows)} period="monthly" day={CLOCK_DAY} />);
}

test('eachPeriodBarNamesTheCommentedAndTotalCounts', () => {
  const markup = figure([row('2026-01', 3, 4), row('2026-02', 5, 8)]);

  expect(markup).toContain('aria-label="2026-01: 3 of 4 PRs commented (75%)"');
  expect(markup).toContain('aria-label="2026-02: 5 of 8 PRs commented (62.5%)"');
});

test('theHeadlineIsTheShareOverTheRange', () => {
  expect(figure([row('2026-01', 3, 4)])).toContain('75%</b> over the range');
});

test('aLowSamplePeriodIsFlaggedAndAPeriodWithoutPrsHasNoShare', () => {
  const markup = figure([row('2026-01', 1, 2, { lowSample: true }), row('2026-02', 0, 0, { lowSample: true })]);

  expect(markup).toContain('class="commented-bar low"');
  expect(markup).toContain('50%*');
  expect(markup).toContain('aria-label="2026-02: no merged PRs"');
});

test('theTrendVerdictIsShown', () => {
  expect(figure([row('2026-01', 3, 4)])).toContain('not enough periods');
});
