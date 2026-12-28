import type { SharePanel, SharePanelRow } from '@fluxion/insight';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { SharePanelFigure } from '@fluxion/pull-requests/web';
import { CLOCK_DAY } from '#src/working-day.ts';
import { aPresentation } from '#test/builders/presentation.ts';
import { aTrend } from '#test/builders/trend.ts';
import { KIT } from '#src/kit.tsx';

function row(period: string, commented: number, n: number, extra: Partial<SharePanelRow> = {}): SharePanelRow {
  return {
    period,
    n,
    part: commented,
    values: n === 0 ? {} : { share: Math.round((commented / n) * 1000) / 10 },
    ...extra,
  };
}

function panelOf(rows: SharePanelRow[]): SharePanel {
  return {
    title: 'Commented PRs',
    description: 'Share of merged PRs with at least one comment or review from a human reviewer',
    partLabel: 'commented',
    restLabel: 'not commented',
    presentation: aPresentation(),
    rows,
    singleValue: { n: 12, part: 9, values: { share: 75 } },
    trend: aTrend(),
  };
}

function figure(rows: SharePanelRow[]): string {
  return renderToStaticMarkup(<SharePanelFigure kit={KIT} panel={panelOf(rows)} period="monthly" day={CLOCK_DAY} />);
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

  expect(markup).toContain('class="share-bar low"');
  expect(markup).toContain('50%*');
  expect(markup).toContain('aria-label="2026-02: no merged PRs"');
});

test('theTrendVerdictIsShown', () => {
  expect(figure([row('2026-01', 3, 4)])).toContain('not enough periods');
});

test('aBarCutOffByTheRangeSaysItIsAPartialPeriod', () => {
  const markup = figure([row('2026-01', 3, 6, { partial: true })]);

  expect(markup).toContain('aria-label="2026-01: 3 of 6 PRs commented (50%), partial period"');
});

test('aBarWithAMigrationGapSaysSo', () => {
  const markup = figure([row('2026-02', 3, 6, { partial: true, migrationGap: true })]);

  expect(markup).toContain('aria-label="2026-02: 3 of 6 PRs commented (50%), partial (migration)"');
});
