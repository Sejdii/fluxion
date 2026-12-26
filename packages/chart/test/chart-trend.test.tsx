import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Chart, type ChartPeriod, type ChartProps, type ChartTrend } from '../src/index.js';

function months(...medians: number[]): ChartPeriod[] {
  return medians.map((median, index) => ({
    period: `2026-${String(index + 1).padStart(2, '0')}`,
    n: 10,
    median,
    p90: median * 2,
    lowSample: false,
    inProgress: false,
  }));
}

const periods = months(14, 13, 15, 12, 11, 12, 10, 9, 10, 8, 9, 8);

const falling: ChartTrend = {
  smoothed: [13.5, 14, 13, 12, 12, 11, 10, 10, 9, 9, 8, 8.5],
  steps: [
    { from: 0, to: 2, value: 14 },
    { from: 3, to: 5, value: 12 },
  ],
  first: { from: 0, to: 2, value: 14, label: 'first 3 months' },
  last: { from: 9, to: 11, value: 8, label: 'last 3 months' },
  fit: { from: { index: 0, value: 14.2 }, to: { index: 11, value: 7.9 } },
};

function draw(overrides: Partial<ChartProps> = {}): string {
  return renderToStaticMarkup(
    <Chart
      kind="line"
      periods={periods}
      label="Median per period"
      format={String}
      trend={falling}
      partialLabel="partial period"
      {...overrides}
    />,
  );
}

const ARROW_AND_SMOOTHED_ON = { initialLayers: { arrow: true, smoothed: true } };

function count(markup: string, pattern: RegExp): number {
  return markup.match(pattern)?.length ?? 0;
}

test('theTrendLayersAreOfferedWithOnlyStartToEndOn', () => {
  expect(draw()).toMatch(
    /aria-pressed="true"[^>]*>Start → end<.*aria-pressed="false"[^>]*>Direction arrow<.*aria-pressed="false"[^>]*>Smoothed line<.*aria-pressed="false"[^>]*>Quarter steps</,
  );
});

test('noArrowAndNoSmoothedLineAreDrawnAtFirst', () => {
  const markup = draw();

  expect(count(markup, /class="trend-arrow[ "]/g) + count(markup, /class="smoothed draw"/g)).toBe(0);
});

test('noTrendLayersAreOfferedWithoutATrend', () => {
  expect(draw({ trend: undefined })).not.toContain('Smoothed line');
});

test('bothEndsAreDrawnAsZonesWithTheirValue', () => {
  expect(draw()).toMatch(
    /class="trend-zone-label"[^>]*>first 3 months<.*class="trend-zone-value"[^>]*>14<.*class="trend-zone-label"[^>]*>last 3 months<.*class="trend-zone-value"[^>]*>8</,
  );
});

test('theDirectionArrowIsDrawnForAClearTrend', () => {
  expect(count(draw(ARROW_AND_SMOOTHED_ON), /class="trend-arrow[ "]/g)).toBe(1);
});

test('noArrowIsDrawnWithoutAFittedLine', () => {
  expect(
    count(draw({ ...ARROW_AND_SMOOTHED_ON, trend: { ...falling, fit: undefined } }), /class="trend-arrow[ "]/g),
  ).toBe(0);
});

test('noZonesAreDrawnWithoutEnds', () => {
  expect(count(draw({ trend: { ...falling, first: undefined, last: undefined } }), /class="trend-zone /g)).toBe(0);
});

test('theSmoothedLineBreaksWherePeriodsHaveNoValue', () => {
  const gappy = { ...falling, smoothed: [13.5, 14, null, 12, 12, 11, 10, 10, 9, 9, 8, null] };

  expect(count(draw({ ...ARROW_AND_SMOOTHED_ON, trend: gappy }), /class="smoothed draw"/g)).toBe(2);
});

test('quarterStepsAreNotDrawnByDefault', () => {
  expect(count(draw(), /class="step/g)).toBe(0);
});

test('theBarsChartOffersTheTrendLayersToo', () => {
  expect(draw({ kind: 'bars' })).toContain('>Direction arrow<');
});

test('theCaptionLeavesOutTheLayersThatAreOff', () => {
  expect(draw()).not.toMatch(/Arrow: direction|Soft line: rolling median/);
});

test('theCaptionExplainsTheShownTrendLayers', () => {
  expect(draw(ARROW_AND_SMOOTHED_ON)).toMatch(
    /Zones: the ends the trend compares.*Arrow: direction over the range, drawn only for a clear trend.*Soft line: rolling median/,
  );
});
