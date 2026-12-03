import type { ComparisonSkip, DashboardMetric } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Controls } from '../src/Controls.js';
import { queryKey, queryString, type Query } from '../src/query.js';
import { Rail } from '../src/Rail.js';
import { Strip } from '../src/Strip.js';

const noTrend = { verdict: 'notEnoughPeriods' as const, usable: 1, needed: 6, smoothed: [], steps: [] };

function skippedChanges(skip: ComparisonSkip): DashboardMetric['tiles']['changes'] {
  return { median: skip, p90: skip, n: skip };
}

const skippedMetric: DashboardMetric = {
  id: 'reviewWaitingTime',
  unit: 'hours',
  rows: [],
  trend: noTrend,
  tiles: { current: { n: 3, values: { median: 20, p90: 40 }, lowSample: true }, previous: { skipped: 'turnedOff' }, changes: skippedChanges({ skipped: 'turnedOff' }) },
};
const sentence = 'No comparison: the comparison is turned off in Settings.';
const query: Query = { repos: ['app'], since: '2026-01-01', until: '2026-02-01', period: 'monthly', compare: 'always' };

test('everyStatisticOfASkippedComparisonShowsADashThatSaysItIsTurnedOff', () => {
  const markup = renderToStaticMarkup(<Strip metric={skippedMetric} previousRange={{ since: '2025-12-01', until: '2025-12-31' }} lowSampleThreshold={5} />);

  expect(markup.match(new RegExp(`class="stat-change change-none" aria-label="${sentence}"`, 'g'))).toHaveLength(2);
  expect(markup.match(/>—<span class="change-tip"/g)).toHaveLength(2);
  expect(markup).toContain(`>${sentence}</span>`);
});

function tilesSkippedFor(previous: ComparisonSkip): string {
  const metric = { ...skippedMetric, tiles: { ...skippedMetric.tiles, previous, changes: skippedChanges(previous) } };
  return renderToStaticMarkup(<Strip metric={metric} previousRange={{ since: '2025-12-01', until: '2025-12-31' }} lowSampleThreshold={5} />);
}

test('aLargeLoadSkipNamesTheNumberAndSaysAlwaysComparesAnyway', () => {
  const markup = tilesSkippedFor({ skipped: 'largeLoad', threshold: 1500 });

  expect(markup).toContain('aria-label="No comparison: the selected range has more than 1,500 merged PRs; set Compare with previous range to Always to compare anyway."');
});

test('anUnavailableCountSkipSuggestsRefreshOrAlways', () => {
  const markup = tilesSkippedFor({ skipped: 'countUnavailable' });

  expect(markup).toContain('aria-label="No comparison: the merged PR count could not be checked; press Refresh to try again, or set Compare with previous range to Always."');
});

test('settingsSelectAutoWhenNoComparisonModeIsChosen', () => {
  const markup = renderToStaticMarkup(
    <Controls options={[{ path: 'app', name: 'app', host: 'github.com' }]} applied={{ repos: ['app'], since: '2026-01-01', until: '2026-02-01', period: 'monthly' }} dayPeriodMaxMonths={12} today={new Date('2026-03-20T10:00:00Z')} onApply={() => undefined} disabled={false} initiallyOpen />,
  );

  expect(markup).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/>Auto/);
});

test('theRailShowsNoChangeForASkippedComparison', () => {
  const markup = renderToStaticMarkup(<Rail metrics={[skippedMetric]} selectedId="reviewWaitingTime" onSelect={() => undefined} loading={false} />);

  expect(markup).toContain('aria-label="Review waiting time, 20h, trend · not enough periods, low sample"');
  expect(markup).not.toContain('%');
});

test('queryStringLeavesAnUnchosenComparisonModeToTheServer', () => {
  expect(queryString({ repos: ['app'], since: '2026-01-01', until: '2026-02-01', period: 'monthly' }, false)).not.toContain('compare');
});

test('queryStringSendsTheComparisonMode', () => {
  expect(new URLSearchParams(queryString({ ...query, compare: 'never' }, false)).get('compare')).toBe('never');
});

test('queryKeyDiffersByComparisonMode', () => {
  expect(queryKey({ ...query, compare: 'never' })).not.toBe(queryKey(query));
});

test('settingsOfferTheComparisonChoicesWithTheAppliedOneSelected', () => {
  const markup = renderToStaticMarkup(
    <Controls options={[{ path: 'app', name: 'app', host: 'github.com' }]} applied={{ ...query, compare: 'never' }} dayPeriodMaxMonths={12} today={new Date('2026-03-20T10:00:00Z')} onApply={() => undefined} disabled={false} initiallyOpen />,
  );

  expect(markup).toContain('Compare with previous range');
  expect(markup).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/>Never/);
  expect(markup).not.toMatch(/<input type="radio"[^>]*checked=""[^>]*\/>Always/);
});

function controlsWith(applied: Query): string {
  return renderToStaticMarkup(<Controls options={[{ path: 'app', name: 'app', host: 'github.com' }]} applied={applied} dayPeriodMaxMonths={12} today={new Date('2026-03-20T10:00:00Z')} onApply={() => undefined} disabled={false} initiallyOpen />);
}

test('settingsShowTheDefaultLargeLoadThresholdWhenNoneIsChosen', () => {
  expect(controlsWith(query)).toMatch(/Large load threshold.*<input type="number"[^>]*value="500"/);
});

test('settingsShowTheAppliedLargeLoadThreshold', () => {
  expect(controlsWith({ ...query, largeLoadThreshold: 1500 })).toMatch(/<input type="number"[^>]*value="1500"/);
});
