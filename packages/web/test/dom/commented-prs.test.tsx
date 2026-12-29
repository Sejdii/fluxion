import type { SharePanel } from '@fluxion/insight';
import type { PullRequestMetricPanel } from '@fluxion/pull-requests';
import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { aTrend } from '#test/builders/trend.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { openSettings, periodButton } from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

const monthly = [
  { period: '2026-09', n: 2, part: 0, values: { share: 0 } },
  { period: '2026-10', n: 3, part: 2, values: { share: 66.7 } },
];
const yearly = [{ period: '2026', n: 5, part: 2, values: { share: 40 } }];

function commented(rows: SharePanel['rows']) {
  const share: SharePanel = {
    title: 'Commented PRs',
    description: 'Share of merged PRs with at least one comment or review from a human reviewer',
    partLabel: 'commented',
    restLabel: 'not commented',
    presentation: { preference: 'neutral', words: ['more', 'fewer'] },
    rows,
    singleValue: { n: 5, part: 2, values: { share: 40 } },
    trend: aTrend(),
  };
  const panels: PullRequestMetricPanel[] = [{ kind: 'share', share }];
  return aDashboardMetric({ ...presented('comments', { name: 'Comments' }), panels });
}

const showing = () =>
  mountApp({
    dashboard: {
      result: byGroup({
        pr: async (query) => aDashboard({ metrics: [commented(query.period === 'yearly' ? yearly : monthly)] }),
      }),
    },
  });

const panel = () => screen.getByRole('figure', { name: 'Commented PRs' });

const bars = () => within(panel()).getAllByRole('listitem');

test('thePanelShowsTheCountsBehindEachPeriodInATooltip', async () => {
  const user = await showing();

  await user.hover(bars().at(-1)!);

  expect(within(panel()).getByRole('status').textContent).toContain('2 of 3 PRs commented (66.7%)');
});

test('thePanelFollowsTheSelectedPeriod', async () => {
  const user = await showing();
  await openSettings(user);

  await user.click(periodButton('Year'));

  await waitFor(() => expect(bars()).toHaveLength(1));
});
