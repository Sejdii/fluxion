import { expect, test } from 'vitest';
import { findMetric, type MetricDefinition } from '../../src/metrics/registry.js';
import { summaryOf } from '../../src/metrics/sample-summary.js';
import { mergedOn } from '../repositories/migration-fixtures.js';

const prSize = findMetric('pr', 'prSize') as MetricDefinition;
const prsMerged = findMetric('pr', 'prsMerged') as MetricDefinition;
const four = mergedOn(...Array<string>(4).fill('2026-03-15'));
const five = mergedOn(...Array<string>(5).fill('2026-03-15'));

test('aSampleHasAValueForEachRequestedStatistic', () => {
  const summary = summaryOf(prSize, { pullRequests: five, coverage: {} }, ['median', 'p90']);

  expect(summary).toEqual({ n: 5, values: { median: 1, p90: 1 } });
});

test('aPerPullRequestMetricOverFewerThanFivePrsIsALowSample', () => {
  const summary = summaryOf(prSize, { pullRequests: four, coverage: {} }, ['median']);

  expect(summary).toEqual({ n: 4, values: { median: 1 }, lowSample: true });
});

test('aCountOfPrsIsNeverALowSample', () => {
  const summary = summaryOf(prsMerged, { pullRequests: four, coverage: {} }, ['total']);

  expect(summary).toEqual({ n: 4, values: { total: 4 } });
});

test('aPartialSampleKeepsItsValueAndItsLowSampleFlag', () => {
  const summary = summaryOf(prSize, { pullRequests: four, coverage: { partial: true } }, ['median']);

  expect(summary).toEqual({ n: 4, values: { median: 1 }, partial: true, lowSample: true });
});

test('aCountOfPrsOverASampleWithNoCountedDaysHasNoValue', () => {
  const coverage = { partial: true, noCountedDays: true } as const;

  const summary = summaryOf(prsMerged, { pullRequests: [], coverage }, ['total']);

  expect(summary).toEqual({ n: 0, values: { total: null }, partial: true, noCountedDays: true });
});

test('aSampleWithNoCountedDaysIsNotALowSample', () => {
  const coverage = { partial: true, noCountedDays: true } as const;

  const summary = summaryOf(prSize, { pullRequests: [], coverage }, ['median']);

  expect(summary).toEqual({ n: 0, values: { median: null }, partial: true, noCountedDays: true });
});
