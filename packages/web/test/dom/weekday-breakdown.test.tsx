import type { PullRequestMetricPanel, WeekdayBreakdown } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboardMetric } from '#test/builders/dashboard.ts';
import { presented } from '#test/builders/presentation.ts';
import { mountDashboard } from '#test/dom/mount-app.tsx';
import { textsIn } from '#test/dom/texts.ts';

const none = { n: 0, lowSample: true as const };

const week: WeekdayBreakdown = {
  n: 7,
  days: [
    { weekday: 'mon', n: 5, median: 2, p90: 2 },
    { weekday: 'tue', n: 2, median: 6, lowSample: true },
    { weekday: 'wed', ...none },
    { weekday: 'thu', ...none },
    { weekday: 'fri', ...none },
    { weekday: 'sat', ...none },
    { weekday: 'sun', ...none },
  ],
};

async function showing(breakdown: WeekdayBreakdown) {
  const panels: PullRequestMetricPanel[] = [{ kind: 'weekday-breakdown', breakdown }];
  const waiting = aDashboardMetric({
    ...presented('reviewWaitingTime', { name: 'Review waiting time' }),
    unit: 'hours',
    panels,
  });
  await mountDashboard({ metrics: [waiting] });
}

const figure = () => screen.getByRole('figure', { name: 'Review waiting time by weekday' });

const textsOf = (selector: string) => textsIn(figure(), selector);

const bar = (name: string | RegExp) => within(figure()).queryByRole('img', { name });

test('everyWeekdayShowsItsPullRequestCount', async () => {
  await showing(week);

  expect(textsOf('.axis.x')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  expect(textsOf('.bin-count')).toEqual(['5 PRs', '2 PRs · low n', '0 PRs', '0 PRs', '0 PRs', '0 PRs', '0 PRs']);
});

test('aWeekdayShowsItsMedianAndP90', async () => {
  await showing(week);

  expect(bar('Mon · median 2.0h')).not.toBeNull();
  expect(bar('Mon · p90 2.0h')).not.toBeNull();
});

test('aLowSampleWeekdayShowsItsMedianAndNoP90', async () => {
  await showing(week);

  expect(bar('Tue · median 6.0h')).not.toBeNull();
  expect(bar(/^Tue · p90/)).toBeNull();
});

test('onlyTheWorkingWeekdaysAreDrawn', async () => {
  await showing({ n: 5, days: week.days.slice(0, 1), nonWorking: 2 });

  expect(textsOf('.axis.x')).toEqual(['Mon']);
});

test('thePullRequestsReadyOnANonWorkingDayAreStated', async () => {
  await showing({ n: 5, days: week.days.slice(0, 1), nonWorking: 2 });

  expect(figure().textContent).toContain('2 PRs left out: ready for review on a non-working day');
});
