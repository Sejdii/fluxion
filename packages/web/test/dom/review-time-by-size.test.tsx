import type { PullRequestMetricPanel, SizeBin } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const times = (median: number, p90: number) => ({ median, p90 });
const none = { n: 0, waiting: {}, total: {}, lowSample: true as const };

const bins: SizeBin[] = [
  { lower: 0, upper: 50, n: 5, waiting: times(2, 6), total: times(8, 30) },
  { lower: 50, upper: 200, n: 2, waiting: times(3, 3), total: times(4, 4), lowSample: true },
  { lower: 200, upper: 500, ...none },
  { lower: 500, upper: 1000, n: 5, waiting: times(12, 12), total: times(20, 20) },
  { lower: 1000, ...none },
];

const panels: PullRequestMetricPanel[] = [{ kind: 'review-time-by-size', bySize: { n: 12, bins } }];
const size = aDashboardMetric({ ...presented('prSize', { name: 'PR size' }), panels });

async function onPrSize() {
  const requests: string[] = [];
  const user = await mountApp({
    dashboard: {
      result: byGroup({
        pr: async () => {
          requests.push('pr');
          return aDashboard({ metrics: [size] });
        },
      }),
    },
  });
  return { user, requests };
}

const figure = () => screen.getByRole('figure', { name: 'Review time by size' });

const textsOf = (selector: string) => [...figure().querySelectorAll(selector)].map((element) => element.textContent);

const barsMatching = (selector: string) => figure().querySelectorAll(selector);

const bar = (name: string) => within(figure()).queryByRole('img', { name });

const p90Button = () => within(figure()).getByRole('button', { name: 'p90' });

test('everyBinStaysInItsPlaceWithItsPullRequestCount', async () => {
  await onPrSize();

  expect(textsOf('.axis.x')).toEqual(['<50', '50–199', '200–499', '500–999', '1000+']);
  expect(textsOf('.bin-count')).toEqual(['5 PRs', '2 PRs · low n', '0 PRs', '5 PRs', '0 PRs']);
});

test('theMedianViewShowsTwoBarsPerBinThatHasPullRequests', async () => {
  await onPrSize();

  expect(barsMatching('.grouped-bar')).toHaveLength(6);
});

test('theMedianViewFadesTheBarsOfASmallBin', async () => {
  await onPrSize();

  expect(barsMatching('.grouped-bar.faded')).toHaveLength(2);
});

test('eachBarShowsItsValue', async () => {
  await onPrSize();

  expect(textsOf('.value-label')).toEqual(['2.0h', '8.0h', '3.0h', '4.0h', '12h', '20h']);
});

test('theP90ViewHasNoBarsForASmallBin', async () => {
  const { user } = await onPrSize();

  await user.click(p90Button());

  expect(barsMatching('.grouped-bar')).toHaveLength(4);
  expect(bar('50–199 lines · waiting p90 3.0h')).toBeNull();
});

test('theSwitchChangesTheStatisticOfTheBarsWithoutANewQuery', async () => {
  const { user, requests } = await onPrSize();

  await user.click(p90Button());

  expect(bar('<50 lines · total p90 30h')).not.toBeNull();
  expect(requests).toHaveLength(1);
});

test('hoveringABarShowsItsBinStatisticAndValue', async () => {
  const { user } = await onPrSize();

  await user.hover(bar('500–999 lines · waiting median 12h')!);

  expect(screen.getByRole('tooltip').textContent).toBe('500–999 lineswaiting median 12h');
});
