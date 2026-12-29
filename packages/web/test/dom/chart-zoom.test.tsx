import type { PullRequestMetricPanel, ReviewTimeMap } from '@fluxion/pull-requests';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aMapPoint } from '#test/builders/review-time-map.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { headingText, metricRow } from '#test/dom/rail.ts';
import {
  drag,
  dragHighlight,
  leaveTheWindow,
  moveFarRightOfThePlot,
  moveTo,
  pressOn,
  release,
  zoomOutButton,
} from '#test/dom/zoom.ts';
import { byGroup } from '#test/fake-source.ts';

const months = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`);
const rows = months.map((period) => aDashboardRow({ period }));
const whole = '2026-01-01 to 2026-12-31';
const marchToSeptember = '2026-03-01 to 2026-09-30';

const map: ReviewTimeMap = {
  points: [aMapPoint({ period: '2026-05' })],
  median: { waiting: 1, completion: 1 },
  periodMedians: { '2026-05': { waiting: 1, completion: 1 } },
};

const panels: PullRequestMetricPanel[] = [{ kind: 'review-time-map', map }];

const metrics = [
  aDashboardMetric({ id: 'prsMerged', rows }),
  aDashboardMetric({ id: 'prSize', rows }),
  aDashboardMetric({
    ...presented('totalReviewTime'),
    unit: 'hours',
    rows,
    panels,
  }),
];

function answerTo({ since, until, fitPeriod }: GroupQuery, mergedInAZoom: number) {
  const range = fitPeriod ? { since, until } : { since: '2026-01-01', until: '2026-12-31' };
  return aDashboard({ range, metrics, ...(fitPeriod ? { n: mergedInAZoom } : {}) });
}

async function opened({ metric = 'prsMerged', mergedInAZoom = 10 } = {}) {
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async (query) => answerTo(query, mergedInAZoom) }) },
  });
  await user.click(metricRow(metric));
  return user;
}

const theMap = () => screen.getByRole('figure', { name: 'Review time map' });

const bandOfMay = () => screen.getByRole('button', { name: 'Show 2026-05' });

test('draggingRightToLeftSelectsTheSameRange', async () => {
  const user = await opened();

  await drag(user, 8, 2);

  expect(await screen.findByText(marchToSeptember)).toBeDefined();
});

test('theHighlightShowsTheDaysOfTheSelection', async () => {
  const user = await opened();

  await pressOn(user, 2);
  await moveTo(user, 4);

  expect(dragHighlight()?.textContent).toBe('2026-03-01 → 2026-05-31');
});

test('aDragLeavingThePlotStopsAtTheLastPeriod', async () => {
  const user = await opened();
  await pressOn(user, 6);

  await moveFarRightOfThePlot(user);

  expect(dragHighlight()?.textContent).toBe('2026-07-01 → 2026-12-31');
});

test('escapeCancelsADrag', async () => {
  const user = await opened();
  await pressOn(user, 2);
  await moveTo(user, 8);

  await user.keyboard('{Escape}');
  await release(user);

  expect(dragHighlight()).toBeNull();
  expect(screen.getByText(whole)).toBeDefined();
  expect(zoomOutButton()).toBeNull();
});

test('theMetricStaysSelectedAfterZooming', async () => {
  const user = await opened({ metric: 'prSize' });

  await drag(user, 2, 8);

  await screen.findByText(marchToSeptember);
  expect(headingText()).toContain('prSize');
});

test('zoomOutStaysOnARangeWithoutMergedPullRequests', async () => {
  const user = await opened({ mergedInAZoom: 0 });

  await drag(user, 3, 5);

  expect(await screen.findByText('No merged PRs in this range')).toBeDefined();
  expect(zoomOutButton()?.disabled).toBe(false);
});

test('aCancelledDragDoesNotFilterTheReviewTimeMap', async () => {
  const user = await opened({ metric: 'totalReviewTime' });
  await pressOn(user, 4);
  await moveTo(user, 6);
  await moveTo(user, 4);

  await user.keyboard('{Escape}');
  await release(user);

  expect(bandOfMay().getAttribute('aria-pressed')).toBe('false');
  expect(theMap().textContent).toContain('Showing the whole range');
});

test('aDragInterruptedByLeavingTheWindowDoesNotZoom', async () => {
  const user = await opened();
  await pressOn(user, 2);
  await moveTo(user, 8);

  leaveTheWindow();
  await release(user);

  expect(dragHighlight()).toBeNull();
  expect(screen.getByText(whole)).toBeDefined();
  expect(zoomOutButton()).toBeNull();
});
