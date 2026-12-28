import type { SharePanel } from '@fluxion/insight';
import type { PullRequestMetricPanel, ReviewTimeMap } from '@fluxion/pull-requests';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aTrend } from '#test/builders/trend.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { metricRow } from '#test/dom/rail.ts';
import { byGroup } from '#test/fake-source.ts';

const share: SharePanel = {
  title: 'Merged within a day',
  description: 'Share of merged PRs merged within 24 hours of being ready for review',
  partLabel: 'within a day',
  restLabel: 'longer',
  presentation: { preference: 'higher', words: ['faster', 'slower'] },
  rows: [{ period: '2026-10', n: 2, part: 1, values: { share: 50 } }],
  singleValue: { n: 2, part: 1, values: { share: 50 } },
  trend: aTrend(),
};

const map: ReviewTimeMap = { points: [], median: {}, periodMedians: {} };

const panels: PullRequestMetricPanel[] = [
  { kind: 'share', share },
  { kind: 'review-time-map', map },
];

const metrics = [
  aDashboardMetric(presented('Review waiting time', { position: 0 })),
  aDashboardMetric({
    ...presented('Total review time', { position: 1 }),
    panels,
  }),
];

test('thePanelAppearsUnderTotalReviewTimeBeforeTheReviewTimeMap', async () => {
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics }) }) },
  });

  await user.click(metricRow('Total review time'));

  const [first, second] = screen.getAllByRole('figure');
  expect(first).toBe(screen.getByRole('figure', { name: 'Merged within a day' }));
  expect(first!.textContent).toContain('50% over the range (1 of 2 PRs)');
  expect(second!.classList).toContain('review-time-map');
});
