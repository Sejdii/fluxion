import type { ChangeSkip, DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Rail } from '../src/Rail.js';
import { Strip } from '../src/Strip.js';

const previousRange = { since: '2026-09-23', until: '2026-10-22' };

function summary(n: number, values: Record<string, number | null>, lowSample = false): DashboardSummary {
  return lowSample ? { n, values, lowSample: true } : { n, values };
}

function perPr(id: string, current: DashboardSummary, previous: DashboardSummary, changes: DashboardMetric['tiles']['changes']): DashboardMetric {
  return { id, unit: 'hours', rows: [], tiles: { current, previous, changes } };
}

function strip(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Strip metric={metric} previousRange={previousRange} lowSampleThreshold={5} />);
}

function rail(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Rail metrics={[metric]} selectedId={metric.id} onSelect={() => undefined} loading={false} />);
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

test('everyStatisticOfTheStripShowsItsOwnChange', () => {
  const markup = strip(waiting);
  expect(markup).toContain('>20% faster<span');
  expect(markup).toContain('>20% fewer<span');
  expect(markup.match(/class="stat-change /g)).toHaveLength(2);
});

test('theChangeIsFocusableAndLabelledWithTheTooltipSentence', () => {
  const markup = strip(waiting);
  const sentence = 'p90 40h vs 2.1d in the previous range (23 Sep – 22 Oct). Change: −20%.';
  expect(markup).toContain(`<button type="button" class="stat-change change-good" aria-label="${sentence}">`);
  expect(markup).toContain(`>${sentence}</span>`);
});

test('aRiseOfPrsMergedIsWordedAsMoreAndGood', () => {
  expect(rail(totalOnly('prsMerged', 60, 50, 20))).toContain('<span class="card-change change-good">20% more</span>');
});

test('neutralMetricsStayNeutral', () => {
  const size = strip(medianOnly('prSize', 200, 100, 100));
  expect(size).toContain('change-neutral');
  expect(size).not.toMatch(/change-(good|bad)/);
  expect(rail(totalOnly('comments', 90, 50, 80))).not.toMatch(/change-(good|bad)/);
});

test('theMergedPrsStatisticIsNeutralOutsidePrsMerged', () => {
  const markup = strip(waiting);
  expect(markup).toContain('Merged PRs 40 vs 50');
  expect(markup.match(/change-good/g)).toHaveLength(1);
  expect(markup.match(/change-neutral/g)).toHaveLength(1);
});

test.each<[ChangeSkip, string]>([
  [{ skipped: 'noPreviousPullRequests' }, 'the previous range had no merged PRs'],
  [{ skipped: 'previousLowSample' }, 'the previous range had fewer than 5 merged PRs'],
  [{ skipped: 'selectedLowSample' }, 'the selected range has fewer than 5 merged PRs'],
  [{ skipped: 'previousZero' }, 'the previous value is zero'],
  [{ skipped: 'previousRangeInGap' }, 'the previous range falls entirely in a migration gap'],
  [{ skipped: 'selectedRangeInGap' }, 'the selected range falls entirely in a migration gap'],
])('aMissingChangeShowsADashWithTheReason%#', (skip, reason) => {
  const markup = strip(skipped(skip));
  expect(markup).toContain(`No comparison: ${reason}.`);
  expect(markup).toContain('change-none" aria-label');
  expect(markup).toMatch(/>—<span class="change-tip"/);
});

test('theP90StatisticKeepsItsLowSampleNote', () => {
  expect(strip(lowSampleSelected())).toContain('<span class="stat-note">low sample</span>');
});

test('theRailShowsNothingForAMissingChange', () => {
  const markup = rail(skipped({ skipped: 'noPreviousPullRequests' }));
  expect(markup).not.toContain('No comparison');
  expect(markup).not.toContain('low sample');
});

test('theRailKeepsTheCurrentLowSampleNote', () => {
  expect(rail(lowSampleSelected())).toContain('<span class="card-note">low sample</span>');
});
