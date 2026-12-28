import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Chart, Sparkline, type ChartPeriod, type ChartProps } from '#src/index.ts';

function period(name: string, median: number | null, overrides: Partial<ChartPeriod> = {}): ChartPeriod {
  return {
    period: name,
    n: median === null ? 0 : 10,
    median,
    p90: median === null ? null : median * 2,
    lowSample: false,
    inProgress: false,
    ...overrides,
  };
}

function months(...medians: (number | null)[]): ChartPeriod[] {
  return medians.map((median, index) => period(`2026-${String(index + 1).padStart(2, '0')}`, median));
}

function draw(periods: ChartPeriod[], overrides: Partial<ChartProps> = {}): string {
  return renderToStaticMarkup(
    <Chart
      kind="line"
      periods={periods}
      label="Median per period"
      format={String}
      partialLabel="partly counted"
      {...overrides}
    />,
  );
}

function texts(markup: string, className: string): string[] {
  return [...markup.matchAll(new RegExp(`class="${className}"[^>]*>([^<]*)<`, 'g'))].map((match) => match[1] ?? '');
}

function count(markup: string, pattern: RegExp): number {
  return markup.match(pattern)?.length ?? 0;
}

test('aGapSplitsTheMedianLineIntoTwoPaths', () => {
  expect(count(draw(months(1, 2, null, 3, 4)), /class="median draw"/g)).toBe(2);
});

test('aGapIsNeverBridgedByAnyLine', () => {
  expect(count(draw(months(1, null, 3)), /class="median draw"/g)).toBe(0);
});

test('everyPeriodWithAValueGetsADot', () => {
  expect(count(draw(months(1, null, 3)), /class="dot pop"/g)).toBe(2);
});

test('theInProgressPeriodIsJoinedByADashedSegment', () => {
  const markup = draw([...months(1, 2), period('2026-03', 3, { inProgress: true })]);

  expect(markup).toMatch(/class="in-progress"[^>]*stroke-dasharray="4 3"/);
});

test('theInProgressPeriodIsNotPartOfTheSolidLine', () => {
  expect(count(draw([...months(1, 2), period('2026-03', 3, { inProgress: true })]), /class="median draw"/g)).toBe(1);
});

test('inProgressAndLowSampleDotsAreHollow', () => {
  const markup = draw([
    period('2026-01', 1, { lowSample: true }),
    period('2026-02', 2),
    period('2026-03', 3, { inProgress: true }),
  ]);

  expect(count(markup, /class="dot hollow pop"/g)).toBe(2);
});

test('hoursTicksAreRoundValues', () => {
  const markup = draw(months(7.4, 22), { unit: 'hours' });

  expect(texts(markup, 'axis y')).toEqual(['0', '6h', '12h', '18h', '24h']);
});

test('countTicksAreRoundValues', () => {
  const markup = draw(months(6.5, 19.5));

  expect(texts(markup, 'axis y')).toEqual(['0', '5', '10', '15', '20', '25']);
});

test('countTicksNeverStepByLessThanOne', () => {
  expect(texts(draw(months(1, 2)), 'axis y')).toEqual(['0', '1', '2', '3']);
});

test('aLowSampleDotIsTaggedLowN', () => {
  expect(draw([period('2026-01', 1), period('2026-02', 2, { lowSample: true })])).toContain('>low n<');
});

test('monthsAreLabelledOnTheXAxisWithTheYearAtTheStartAndInJanuary', () => {
  const markup = draw([period('2025-12', 1), period('2026-01', 2), period('2026-02', 3)]);

  expect(texts(markup, 'axis x')).toEqual(['Dec 2025', 'Jan 2026', 'Feb']);
});

test('weeksAreLabelledByTheirFirstDay', () => {
  expect(draw([period('2026-03-02', 1)])).toContain('>2 Mar<');
});

test('monthPeriodsCarryValueLabels', () => {
  expect(count(draw(months(1, null, 3)), /class="value-label fade"/g)).toBe(2);
});

test('weekPeriodsCarryNoValueLabels', () => {
  expect(count(draw([period('2026-03-02', 1), period('2026-03-09', 2)]), /class="value-label/g)).toBe(0);
});

test('theP90BandIsNotDrawnByDefault', () => {
  expect(count(draw(months(1, 2)), /class="(band|p90)/g)).toBe(0);
});

test('theCountBarsAreNotDrawnByDefault', () => {
  expect(count(draw(months(1, 2)), /class="n-bar/g)).toBe(0);
});

test('theLayerTogglesStartOff', () => {
  expect(count(draw(months(1, 2)), /aria-pressed="false"/g)).toBe(2);
});

test('commentTotalsCanBeShownOnlyWhereTheMetricHasThem', () => {
  expect(draw(months(1, 2))).not.toContain('Comment total bars');
  expect(draw(months(1, 2), { commentTotals: true })).toMatch(/aria-pressed="false"[^>]*>Comment total bars</);
});

test('barsKindDrawsOneBarPerNonEmptyPeriod', () => {
  expect(count(draw(months(4, null, 6), { kind: 'bars' }), /class="count-bar grow"/g)).toBe(2);
});

test('barsKindDrawsNoLine', () => {
  expect(count(draw(months(4, 5), { kind: 'bars' }), /class="median/g)).toBe(0);
});

test('theChartIsLabelledForAssistiveTechnology', () => {
  expect(draw(months(1))).toContain('role="img" aria-label="Median per period"');
});

test('replayIsOffered', () => {
  expect(draw(months(1))).toContain('>↻ Replay</button>');
});

test('sparklineIsHiddenFromAssistiveTechnology', () => {
  expect(renderToStaticMarkup(<Sparkline kind="line" periods={months(1, 2)} />)).toContain('aria-hidden="true"');
});

test('sparklineBreaksAtGapsToo', () => {
  expect(
    count(renderToStaticMarkup(<Sparkline kind="line" periods={months(1, 2, null, 3, 4)} />), /class="median"/g),
  ).toBe(2);
});

test('sparklineIsScaledToTheLineItDrawsNotToP90', () => {
  const markup = renderToStaticMarkup(
    <Sparkline kind="line" periods={[period('2026-01', 10, { p90: 100 }), period('2026-02', 5, { p90: 100 })]} />,
  );

  expect(markup).toMatch(/class="median"[^>]* d="M[\d.]+ 4\.0 /);
});

test('sparklineShowsAnIsolatedPeriodAsADot', () => {
  expect(
    count(renderToStaticMarkup(<Sparkline kind="line" periods={months(1, null, 3)} />), /class="spark-dot"/g),
  ).toBe(2);
});

test('theCaptionExplainsAShadedPeriodInTheCallersWords', () => {
  expect(draw([period('2026-01', 1, { partial: true })])).toContain('>Shaded: partly counted<');
});

test('aPeriodWithoutItemsKeepsItsDotWhenItsValueStandsWithoutThem', () => {
  const quiet = period('2026-01', 3, { n: 0, standsWithoutItems: true });

  expect(count(draw([quiet]), /class="dot pop"/g)).toBe(1);
});

test('theCaptionNamesEveryReasonAPeriodIsShaded', () => {
  const periods = [
    period('2026-01', 1, { partial: true, partialLabel: 'cut short' }),
    period('2026-02', 1, { partial: true }),
  ];

  expect(draw(periods)).toContain('>Shaded: cut short or partly counted<');
});
