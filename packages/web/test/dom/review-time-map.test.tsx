import type { PullRequestMetricPanel, ReviewTimeMap } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aMapPoint, anUnansweredMapPoint } from '#test/builders/review-time-map.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

const map: ReviewTimeMap = {
  points: [
    aMapPoint({ number: 1, comments: 3, commentOffsets: [2, 3, 4] }),
    aMapPoint({ number: 2, waitingHours: 30, completionHours: 1, totalHours: 31 }),
    anUnansweredMapPoint({ number: 3, waitingHours: 4, totalHours: 4 }),
    aMapPoint({ number: 4, period: '2026-08', waitingHours: 1, completionHours: 20, totalHours: 21 }),
  ],
  median: { waiting: 3, completion: 6 },
  periodMedians: { '2026-08': { waiting: 1, completion: 20 }, '2026-10': { waiting: 4, completion: 3.5 } },
};

const panels: PullRequestMetricPanel[] = [{ kind: 'review-time-map', map }];

const totalReviewTime = aDashboardMetric({
  ...presented('totalReviewTime', { name: 'Total review time' }),
  unit: 'hours',
  rows: ['2026-08', '2026-09', '2026-10'].map((period) => aDashboardRow({ period })),
  panels,
});

const showing = () => mountDashboard({ metrics: [totalReviewTime] });

const figure = () => screen.getByRole('figure', { name: 'Review time map' });

const dot = (number: number) => within(figure()).getByRole('button', { name: new RegExp(`^acme/app #${number} `) });

const waitingLineX = () => figure().querySelector('.median-line.waiting')!.getAttribute('x1');

const timelineOf = (number: number) => screen.getByRole('region', { name: `Timeline of acme/app #${number}` });

test('theMapOpensOnEveryMergedPullRequestOfTheRange', async () => {
  await showing();

  expect(within(figure()).getAllByRole('button', { name: /^acme\/app #/ })).toHaveLength(4);
  expect(figure().textContent).toContain('Showing the whole range · 4 merged PRs');
});

test('theFourCornersAndTheLaneAreLabelled', async () => {
  await showing();

  expect([...figure().querySelectorAll('.corner')].map((corner) => corner.textContent)).toEqual([
    'Merged without response',
    'Quick pickup, slow finish',
    'Slow pickup, slow finish',
    'Quick pickup, quick finish',
    'Slow pickup, quick finish',
  ]);
});

test('theMedianLinesFollowThePullRequestsShown', async () => {
  const user = await showing();
  const before = waitingLineX();

  await user.click(screen.getByRole('button', { name: 'Show 2026-08' }));

  expect(figure().querySelector('.map-legend')!.textContent).toContain('median waiting 1.0h');
  expect(waitingLineX()).not.toBe(before);
});

test('hoveringADotShowsItsRepositoryNumberAndTimes', async () => {
  const user = await showing();

  await user.hover(dot(1));

  expect(screen.getByRole('tooltip').textContent).toBe(
    'acme/app #1 · waiting 2.0h · completion 6.0h · total 8.0h · 3 comments',
  );
});

test('noTimelineShowsBeforeADotIsClicked', async () => {
  await showing();

  expect(screen.queryByRole('region', { name: /^Timeline of/ })).toBeNull();
});

test('clickingADotShowsItsTimelineWithALinkToThePullRequest', async () => {
  const user = await showing();

  await user.click(dot(1));

  const timeline = timelineOf(1);
  expect(timeline.textContent).toContain('Waiting 2.0h · completion 6.0h · total 8.0h');
  expect(timeline.querySelectorAll('.timeline-tick')).toHaveLength(3);
  expect(within(timeline).getByRole('link').getAttribute('href')).toBe('https://github.com/acme/app/pull/1');
});

test('theTimelineOfAPullRequestWithoutAResponseSaysSo', async () => {
  const user = await showing();

  await user.click(dot(3));

  expect(timelineOf(3).textContent).toContain('merged without a human response');
});
