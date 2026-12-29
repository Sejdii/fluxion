import type { PullRequestMetricPanel, ReviewTimeMap } from '@fluxion/pull-requests';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric, aDashboardRow } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aMapPoint } from '#test/builders/review-time-map.ts';
import { announced, focusTheChart } from '#test/dom/chart-cursor.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { metricRow } from '#test/dom/rail.ts';
import { byGroup } from '#test/fake-source.ts';

const rows = ['2026-04', '2026-05'].map((period) => aDashboardRow({ period }));
const map: ReviewTimeMap = {
  points: [aMapPoint({ period: '2026-05' })],
  median: { waiting: 1, completion: 1 },
  periodMedians: { '2026-05': { waiting: 1, completion: 1 } },
};
const panels: PullRequestMetricPanel[] = [{ kind: 'review-time-map', map }];
const metrics = [aDashboardMetric({ ...presented('totalReviewTime'), unit: 'hours', rows, panels })];

async function opened() {
  const user = await mountApp({ dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics }) }) } });
  await user.click(metricRow('totalReviewTime'));
  focusTheChart();
  return user;
}

const bandOfMay = () => screen.getByRole('button', { name: 'Show 2026-05' });

test('enterSelectsThePeriodUnderTheCursorAsAClickDoes', async () => {
  const user = await opened();

  await user.keyboard('{Enter}');

  expect(bandOfMay().getAttribute('aria-pressed')).toBe('true');
});

test('enterAgainUnselectsThePeriod', async () => {
  const user = await opened();

  await user.keyboard('{Enter}{Enter}');

  expect(bandOfMay().getAttribute('aria-pressed')).toBe('false');
});

test('aPeriodSelectedWithEnterIsAnnounced', async () => {
  const user = await opened();

  await user.keyboard('{Enter}');

  expect(announced()).toContain('2026-05 selected');
});

test('aPeriodUnselectedWithEnterIsAnnounced', async () => {
  const user = await opened();

  await user.keyboard('{Enter}{Enter}');

  expect(announced()).toContain('2026-05 no longer selected');
});
