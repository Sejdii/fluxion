import type { PullRequestMetricPanel } from '@fluxion/pull-requests';
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';

test('theDistributionOfAPartialRangeIsMarkedPartial', async () => {
  const distribution = { n: 5, partial: true as const, bins: [{ lower: 0, count: 5 }] };
  const panels: PullRequestMetricPanel[] = [{ kind: 'distribution', distribution }];

  await mountDashboard({
    metrics: [
      aDashboardMetric({
        ...presented('reviewWaitingTime', { name: 'Review waiting time' }),
        panels,
      }),
    ],
  });

  const figure = screen.getByRole('figure', { name: 'Distribution of review waiting time' });
  expect(figure.textContent).toContain('partial (migration)');
});
