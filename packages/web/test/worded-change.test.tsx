import type { DashboardMetric, DashboardSummary } from '@fluxion/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Rail } from '../src/Rail.js';

function summary(n: number, values: Record<string, number | null>): DashboardSummary {
  return { n, values };
}

function medianChange(id: string, percent: number): DashboardMetric {
  return {
    id,
    unit: 'hours',
    rows: [],
    tiles: { current: summary(40, { median: 20, p90: 40 }), previous: summary(50, { median: 40, p90: 50 }), changes: { median: { percent, current: 20, previous: 40 }, p90: { percent, current: 40, previous: 50 }, n: { percent: -20, current: 40, previous: 50 } } },
  };
}

function card(metric: DashboardMetric): string {
  return renderToStaticMarkup(<Rail metrics={[metric]} selectedId={metric.id} onSelect={() => undefined} loading={false} />);
}

test('aFallInWaitingTimeIsWordedAsFasterAndGood', () => {
  expect(card(medianChange('reviewWaitingTime', -50))).toContain('<span class="card-change change-good">50% faster</span>');
});

test('aRiseInWaitingTimeIsWordedAsSlowerAndBad', () => {
  expect(card(medianChange('totalReviewTime', 25))).toContain('<span class="card-change change-bad">25% slower</span>');
});

test('aRiseInPrSizeIsWordedAsLargerAndNeutral', () => {
  expect(card(medianChange('prSize', 50))).toContain('<span class="card-change change-neutral">50% larger</span>');
});

test('noChangeIsWordedAsUnchanged', () => {
  expect(card(medianChange('reviewers', 0))).toContain('<span class="card-change change-neutral">unchanged</span>');
});

test('theCardIsNamedWithTheWordedChangeAgainstThePreviousRange', () => {
  expect(card(medianChange('prSize', 50))).toContain('aria-label="PR size, 20h, 50% larger than the previous range"');
});
