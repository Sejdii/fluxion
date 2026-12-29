import type { Distribution, PullRequestMetricPanel } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aSummary } from '#test/builders/summary.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

const EDGES = [0, 1, 4, 8, 24, 48, 120];

function distributionOf(counts: number[], overrides: Partial<Distribution> = {}): Distribution {
  return {
    n: counts.reduce((total, count) => total + count, 0),
    bins: counts.map((count, index) => {
      const upper = EDGES[index + 1];
      return { lower: EDGES[index]!, ...(upper === undefined ? {} : { upper }), count };
    }),
    ...overrides,
  };
}

const spread = distributionOf([1, 2, 1, 1, 1, 2, 1]);
const lowSample = distributionOf([0, 2, 1, 0, 0, 0, 0], { lowSample: true });

function waiting(distribution: Distribution) {
  const panels: PullRequestMetricPanel[] = [{ kind: 'distribution', distribution }];
  return aDashboardMetric({
    ...presented('reviewWaitingTime', { name: 'Review waiting time' }),
    unit: 'hours',
    singleValue: aSummary({ n: distribution.n, values: { median: 12, p90: 200 } }),
    panels,
  });
}

const figure = () => screen.getByRole('figure', { name: 'Distribution of review waiting time' });

const textsOf = (selector: string) => [...figure().querySelectorAll(selector)].map((element) => element.textContent);

const marker = (name: string | RegExp) => within(figure()).queryByRole('img', { name });

const numberOf = (element: Element, attribute: string) => Number(element.getAttribute(attribute));

function barOf(index: number) {
  const bar = figure().querySelectorAll('.count-bar')[index]!;
  return { x: numberOf(bar, 'x'), width: numberOf(bar, 'width') };
}

const markerX = (name: string) => numberOf(marker(name)!.querySelector('line')!, 'x1');

async function showing(distribution: Distribution) {
  return mountDashboard({ metrics: [waiting(distribution)] });
}

test('theDistributionShowsTheCountOfEachBin', async () => {
  await showing(spread);

  expect(textsOf('.axis.x')).toEqual(['<1h', '1–4h', '4–8h', '8–24h', '1–2d', '2–5d', '>5d']);
  expect(textsOf('.bin-count')).toEqual(['1', '2', '1', '1', '1', '2', '1']);
});

test('aBarTooltipShowsItsCountAndShareOfTheRange', async () => {
  const user = await showing(spread);

  await user.hover(figure().querySelectorAll('.hover')[1]!);

  expect(screen.getByRole('tooltip').textContent).toBe('1–4h2 PRs · 22% of the range');
});

test('theMedianMarkerSitsInProportionInsideItsBin', async () => {
  await showing(spread);

  const eightToTwentyFourHours = barOf(3);

  expect(markerX('median')).toBeCloseTo(eightToTwentyFourHours.x + eightToTwentyFourHours.width * 0.25);
});

test('aMarkerInTheOpenBinIsCentredAndLabelledWithItsValue', async () => {
  await showing(spread);

  const overFiveDays = barOf(6);

  expect(markerX('p90 8.3d')).toBeCloseTo(overFiveDays.x + overFiveDays.width / 2);
});

test('aLowSampleShowsItsBarsFlaggedAsALowSample', async () => {
  await showing(lowSample);

  expect(textsOf('.bin-count')).toEqual(['0', '2', '1', '0', '0', '0', '0']);
  expect(textsOf('.distribution-note')).toEqual(['low sample']);
});

test('aLowSampleHasAMedianMarkerButNoP90Marker', async () => {
  await showing(lowSample);

  expect(marker('median')).not.toBeNull();
  expect(marker(/^p90/)).toBeNull();
});

test('aRangeWithNoMergedPrsShowsTheEmptyStateInsteadOfADistribution', async () => {
  await mountDashboard({ n: 0, metrics: [waiting(distributionOf([0, 0, 0, 0, 0, 0, 0]))] });

  expect(screen.getByText('No merged PRs in this range')).toBeDefined();
  expect(screen.queryByRole('figure')).toBeNull();
});
