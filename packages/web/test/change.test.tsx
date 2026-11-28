import type { ChangeSkip, DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Rail } from '../src/Rail.js';
import { Tiles } from '../src/Tiles.js';

const previousRange = { since: '2026-09-23', until: '2026-10-22' };

function summary(n: number, values: Record<string, number | null>, lowSample = false): DashboardSummary {
  return lowSample ? { n, values, lowSample: true } : { n, values };
}

function perPr(id: string, current: DashboardSummary, previous: DashboardSummary, changes: DashboardMetric['tiles']['changes']): DashboardMetric {
  return { id, unit: 'hours', rows: [], tiles: { current, previous, changes } };
}

function tiles(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Tiles metric={metric} previousRange={previousRange} lowSampleThreshold={5} />);
}

function rail(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Rail metrics={[metric]} selectedId={metric.id} onSelect={() => undefined} controls={null} loading={false} />);
}

const waiting = perPr('reviewWaitingTime', summary(40, { median: 20, p90: 40 }), summary(50, { median: 40, p90: 50 }), {
  median: { percent: -50, current: 20, previous: 40 },
  p90: { percent: -20, current: 40, previous: 50 },
  n: { percent: -20, current: 40, previous: 50 },
});

function medianOnly(id: string, current: number, previous: number, percent: number): DashboardMetric {
  return perPr(id, summary(40, { median: current, p90: 1 }), summary(50, { median: previous, p90: 1 }), { median: { percent, current, previous }, p90: { percent: 0, current: 1, previous: 1 }, n: { percent: -20, current: 40, previous: 50 } });
}

function skipped(skip: ChangeSkip): DashboardMetric {
  return perPr('reviewWaitingTime', summary(40, { median: 1, p90: 1 }), summary(40, { median: 1, p90: 1 }), { median: skip, p90: skip, n: skip });
}

function lowSampleSelected(): DashboardMetric {
  const metric = skipped({ skipped: 'selectedLowSample' });
  return { ...metric, tiles: { ...metric.tiles, current: summary(3, { median: 1, p90: 1 }, true) } };
}

function totalOnly(id: string, current: number, previous: number, percent: number): DashboardMetric {
  return { id, rows: [], tiles: { current: summary(60, { total: current }), previous: summary(50, { total: previous }), changes: { total: { percent, current, previous }, n: { percent: 20, current: 60, previous: 50 } } } };
}

test('everyPerPrTileShowsItsOwnChange', () => {
  const markup = tiles(waiting);
  expect(markup).toContain('▼ 50%');
  expect(markup.match(/>▼ 20%</g)).toHaveLength(2);
  expect(markup.match(/class="change /g)).toHaveLength(3);
});

test('theChangeIsFocusableAndLabelledWithTheTooltipSentence', () => {
  const markup = tiles(waiting);
  const sentence = 'Median 20h vs 40h in the previous range (23 Sep – 22 Oct). Change: −50%.';
  expect(markup).toContain(`<button type="button" class="change change-good" aria-label="${sentence}">`);
  expect(markup).toContain(`>${sentence}</span>`);
});

test('countMetricTotalTileShowsChangeAndRisesAreGoodForPrsMerged', () => {
  const markup = tiles(totalOnly('prsMerged', 60, 50, 20));
  expect(markup).toContain('change-good');
  expect(markup).toContain('▲ 20%');
  expect(markup).toContain('Total 60 vs 50 in the previous range (23 Sep – 22 Oct). Change: +20%.');
});

test('aRiseInWaitingTimeIsBad', () => {
  expect(tiles(medianOnly('reviewWaitingTime', 200, 100, 100))).toContain('change-bad');
});

test('neutralMetricsStayNeutral', () => {
  const size = tiles(medianOnly('prSize', 200, 100, 100));
  expect(size).toContain('change-neutral');
  expect(size).not.toMatch(/change-(good|bad)/);
  expect(tiles(totalOnly('comments', 90, 50, 80))).not.toMatch(/change-(good|bad)/);
});

test('theMergedPrsTileIsNeutralOutsidePrsMerged', () => {
  const markup = tiles(waiting);
  expect(markup).toContain('Merged PRs 40 vs 50');
  expect(markup.match(/change-good/g)).toHaveLength(2);
  expect(markup.match(/change-neutral/g)).toHaveLength(1);
});

test('aZeroChangeIsNeutral', () => {
  const markup = tiles(medianOnly('reviewWaitingTime', 100.2, 100, 0));
  expect(markup).toContain('● 0%');
  expect(markup).toContain('class="change change-neutral"');
});

test.each<[ChangeSkip, string]>([
  [{ skipped: 'noPreviousPullRequests' }, 'the previous range had no merged PRs'],
  [{ skipped: 'previousLowSample' }, 'the previous range had fewer than 5 merged PRs'],
  [{ skipped: 'selectedLowSample' }, 'the selected range has fewer than 5 merged PRs'],
  [{ skipped: 'previousZero' }, 'the previous value is zero'],
  [{ skipped: 'previousRangeInGap' }, 'the previous range falls entirely in a migration gap'],
  [{ skipped: 'selectedRangeInGap' }, 'the selected range falls entirely in a migration gap'],
])('aMissingChangeShowsADashWithTheReason%#', (skip, reason) => {
  const markup = tiles(skipped(skip));
  expect(markup).toContain(`No comparison: ${reason}.`);
  expect(markup).toContain('>—</span>');
});

test('theP90TileKeepsItsLowSampleNote', () => {
  expect(tiles(lowSampleSelected())).toContain('<span class="muted">low sample</span>');
});

test('theRailRowShowsACompactColouredChangeAndShortLabel', () => {
  const markup = rail(waiting);
  expect(markup).toContain('<span class="muted change-good">▼ 50%</span>');
  expect(markup).toContain('aria-label="Review waiting time, 20h, down 50% vs previous range"');
});

test('theRailShowsNothingForAMissingChange', () => {
  const markup = rail(skipped({ skipped: 'noPreviousPullRequests' }));
  expect(markup).not.toContain('No comparison');
  expect(markup).not.toContain('low sample');
});

test('theRailKeepsTheCurrentLowSampleNote', () => {
  expect(rail(lowSampleSelected())).toContain('low sample');
});
