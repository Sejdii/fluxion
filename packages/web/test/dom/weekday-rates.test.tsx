import type { GitMetricPanel, WeekdayRates } from '@fluxion/git-history';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aGitDashboard, aGitDashboardMetric } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { textsIn } from '#test/dom/texts.ts';
import { byGroup } from '#test/fake-source.ts';

const week: WeekdayRates = {
  days: [
    { weekday: 'mon', dayCount: 2, total: 3, dailyRate: 1.5 },
    { weekday: 'tue', dayCount: 1, total: 1, dailyRate: 1 },
    { weekday: 'wed', dayCount: 0, total: 0 },
  ],
};

const COMMITS = { title: 'Commits', unit: 'commits/day', countUnit: 'commits' };

async function showing(rates: WeekdayRates, described = COMMITS) {
  const panels: GitMetricPanel[] = [{ kind: 'weekday-rates', ...described, rates }];
  const commits = aGitDashboardMetric({
    id: 'commits',
    chart: { title: 'Commits', ids: ['commits'], dimensions: [] },
    panels,
  });
  await mountApp({
    dashboard: {
      groups: async () => [aGroup({ id: 'git', label: 'Git history', noun: 'commits' })],
      result: byGroup({ git: async () => aGitDashboard({ metrics: [commits] }) }),
    },
  });
}

const figure = () => screen.getByRole('figure', { name: 'Commits by weekday' });
const textsOf = (selector: string) => textsIn(figure(), selector);
const bar = (name: string | RegExp) => within(figure()).queryByRole('img', { name });

test('everyWeekdayShowsItsDailyRate', async () => {
  await showing(week);

  expect(textsOf('.axis.x')).toEqual(['Mon', 'Tue', 'Wed']);
  expect(bar('Mon · daily rate 1.5')).not.toBeNull();
  expect(bar(/^Wed/)).toBeNull();
});

test('everyWeekdayShowsItsTotalAndNumberOfDays', async () => {
  await showing(week);

  expect(textsOf('.bin-count')).toEqual(['3 in 2 days', '1 in 1 day', '0 in 0 days']);
});

test('theCommitsLeftOutOnNonWorkingDaysAreStated', async () => {
  await showing({ ...week, nonWorking: 2 });

  expect(figure().textContent).toContain('2 commits left out: committed on a non-working day');
});

const ADDED = { title: 'Lines added', unit: 'lines/day', countUnit: 'lines' };
const addedFigure = () => screen.queryByRole('figure', { name: 'Lines added by weekday' });

test('theFigureIsNamedAfterThePart', async () => {
  await showing(week, ADDED);

  expect(addedFigure()).not.toBeNull();
});

test('theLinesLeftOutOnNonWorkingDaysAreStated', async () => {
  await showing({ ...week, nonWorking: 1200 }, ADDED);

  expect(addedFigure()?.textContent).toContain('1,200 lines left out: committed on a non-working day');
});
