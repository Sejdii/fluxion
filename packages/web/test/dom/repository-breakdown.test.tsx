import { screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { aSummary } from '#test/builders/summary.ts';
import { focusTheChart } from '#test/dom/chart-cursor.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const gitGroup = aGroup({ id: 'git', label: 'Git history', noun: 'commits' });

const names = (count: number) => Array.from({ length: count }, (_, index) => `acme/repo${index + 1}`);

function commitsSplitInto(repositories: string[] | undefined) {
  const parts = repositories?.map((_, index) => (index === 0 ? 3 : index === 1 ? 1 : 0));
  const split = parts ? { parts } : {};
  const earlier = repositories?.map((_, index) => (index === 0 ? 2 : index === 1 ? 6 : 0));
  const whole = parts?.map((part, index) => part + earlier![index]!);
  return aGitDashboard({
    metrics: [
      aGitDashboardMetric({
        ...(repositories ? { breakdown: { repositories } } : {}),
        rows: [
          aGitDashboardRow({ period: '2026-02', values: { total: 8 }, ...(repositories ? { parts: earlier } : {}) }),
          aGitDashboardRow({ period: '2026-03', values: { total: 4 }, ...split }),
        ],
        singleValue: aSummary({ n: 12, values: { total: 12 }, ...(repositories ? { parts: whole } : {}) }),
      }),
    ],
  });
}

const mountCommits = (repositories: string[] | undefined) =>
  mountApp({
    dashboard: {
      groups: async () => [gitGroup],
      result: byGroup({ git: async () => commitsSplitInto(repositories) }),
    },
  });

type User = ReturnType<typeof userEvent.setup>;

const byRepository = () => screen.queryByRole('button', { name: 'By repository' });
const sideTable = () => screen.queryByRole('table', { name: 'Repository breakdown' });
const cellsOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

const turnOn = (user: User) => user.click(byRepository()!);

test('theBreakdownIsOffWhenTheDashboardStarts', async () => {
  await mountCommits(['acme/api', 'acme/web']);

  expect(screen.getByRole('button', { name: 'Pooled' }).getAttribute('aria-pressed')).toBe('true');
  expect(byRepository()?.getAttribute('aria-pressed')).toBe('false');
  expect(sideTable()).toBeNull();
});

test('theSideTableListsEveryRepositoryWithItsValueAndShareInStackOrder', async () => {
  const user = await mountCommits(['acme/api', 'acme/docs', 'acme/web']);

  await turnOn(user);

  expect(cellsOf(sideTable()!)).toEqual([
    ['Whole range', '12', ''],
    ['acme/web', '0', '0%'],
    ['acme/docs', '7', '58%'],
    ['acme/api', '5', '42%'],
  ]);
});

test('theSideTableReplacesTheTooltip', async () => {
  const user = await mountCommits(['acme/api', 'acme/web']);
  await turnOn(user);

  await user.click(screen.getByRole('application'));

  expect(screen.queryByRole('tooltip')).toBeNull();
});

test('theDataTableListsEveryRepositoryWhileTheBreakdownIsOn', async () => {
  const user = await mountCommits(['acme/api', 'acme/web']);
  await turnOn(user);

  await user.click(screen.getByRole('button', { name: 'View data' }));

  expect(cellsOf(screen.getAllByRole('table').at(-1)!)).toEqual([
    ['Period', 'Commits', 'acme/api', 'acme/web'],
    ['2026-02', '3', '2', '6'],
    ['2026-03', '3', '3', '1'],
  ]);
});

test('theDataTableOfASizeListsEveryRepositoryWhileTheBreakdownIsOn', async () => {
  const view = { kind: 'size' as const, changeLabel: 'Net change' };
  const size = aGitDashboardMetric({
    view,
    breakdown: { repositories: ['acme/api', 'acme/web'] },
    rows: [aGitDashboardRow({ period: '2026-03', values: { total: 4, change: 1 }, parts: [3, 1] })],
    singleValue: aSummary({ n: 4, values: { total: 4, change: 1 }, parts: [3, 1] }),
  });
  const user = await mountApp({
    dashboard: {
      groups: async () => [gitGroup],
      result: byGroup({ git: async () => aGitDashboard({ metrics: [size] }) }),
    },
  });
  await turnOn(user);

  await user.click(screen.getByRole('button', { name: 'View data' }));

  expect(cellsOf(screen.getAllByRole('table').at(-1)!)).toEqual([
    ['Period', 'Commits', 'commits', 'Net change', 'acme/api', 'acme/web'],
    ['2026-03', '3', '4', '+1', '3', '1'],
  ]);
});

test('oneRepositoryHasNoSwitch', async () => {
  await mountCommits(['acme/api']);

  expect(byRepository()).toBeNull();
});

test('sevenRepositoriesHaveTheSwitch', async () => {
  await mountCommits(names(7));

  expect(byRepository()).not.toBeNull();
});

const nine = names(9);
const nineParts = [9, 2, 8, 1, 7, 6, 5, 4, 3];

async function mountGroupedCommits() {
  const metric = aGitDashboardMetric({
    breakdown: { repositories: nine, other: ['acme/repo2', 'acme/repo4'] },
    rows: [aGitDashboardRow({ period: '2026-03', values: { total: 45 }, parts: nineParts })],
    singleValue: aSummary({ n: 45, values: { total: 45 }, parts: nineParts }),
  });
  const user = await mountApp({
    dashboard: {
      groups: async () => [gitGroup],
      result: byGroup({ git: async () => aGitDashboard({ metrics: [metric] }) }),
    },
  });
  await turnOn(user);
  return user;
}

const segments = () => [...document.querySelectorAll('.chart .stack-segment')];
const segmentNames = () => segments().map((segment) => segment.getAttribute('data-segment'));

const namedFromTheTop = [
  ['acme/repo9', '3', '7%'],
  ['acme/repo8', '4', '9%'],
  ['acme/repo7', '5', '11%'],
  ['acme/repo6', '6', '13%'],
  ['acme/repo5', '7', '16%'],
  ['acme/repo3', '8', '18%'],
  ['acme/repo1', '9', '20%'],
];

test('otherIsLastInTheStackAndInGrey', async () => {
  await mountGroupedCommits();

  expect(segmentNames()).toEqual([...namedFromTheTop.map(([name]) => name).reverse(), 'Other']);
  expect(segments().map((segment) => segment.getAttribute('fill'))).toEqual([
    ...[1, 2, 3, 4, 5, 6, 7].map((color) => `var(--repo-${color})`),
    'var(--repo-other)',
  ]);
});

test('otherIsOnTopInTheSideTable', async () => {
  await mountGroupedCommits();

  expect(cellsOf(sideTable()!)).toEqual([['Whole range', '45', ''], ['Other', '3', '7%'], ...namedFromTheTop]);
});

test('isolatingOtherListsItsRepositoriesWithTheirValues', async () => {
  const user = await mountGroupedCommits();

  await user.click(repositoryRow('Other'));

  expect(cellsOf(sideTable()!).slice(1, 5)).toEqual([
    ['Other', '3', '7%'],
    ['acme/repo2', '2', ''],
    ['acme/repo4', '1', ''],
    ['acme/repo9', '3', '7%'],
  ]);
  expect(dimmedSegments()).not.toContain('Other');
  expect(dimmedSegments()).toHaveLength(7);
});

test('theDataTableStillListsEveryRepositoryWhenSomeAreInOther', async () => {
  const user = await mountGroupedCommits();

  await user.click(screen.getByRole('button', { name: 'View data' }));

  expect(cellsOf(screen.getAllByRole('table').at(-1)!)).toEqual([
    ['Period', 'Commits', ...nine],
    ['2026-03', '3', ...nineParts.map(String)],
  ]);
});

test('aMetricWithoutABreakdownHasNoSwitch', async () => {
  await mountCommits(undefined);

  expect(byRepository()).toBeNull();
});

const hoverBandOf = (period: number) => document.querySelectorAll('.chart svg rect.hover')[period]!;

const february = [
  ['2026-02', '8', ''],
  ['acme/web', '6', '75%'],
  ['acme/api', '2', '25%'],
];
const wholeRange = [
  ['Whole range', '12', ''],
  ['acme/web', '7', '58%'],
  ['acme/api', '5', '42%'],
];

async function mountSplitCommits() {
  const user = await mountCommits(['acme/api', 'acme/web']);
  await turnOn(user);
  return user;
}

test('theSideTableShowsTheHoveredPeriod', async () => {
  const user = await mountSplitCommits();

  await user.hover(hoverBandOf(0));

  expect(cellsOf(sideTable()!)).toEqual(february);
});

test('theSideTableReturnsToTheWholeRangeWhenThePointerLeaves', async () => {
  const user = await mountSplitCommits();
  await user.hover(hoverBandOf(0));

  await user.unhover(hoverBandOf(0));

  expect(cellsOf(sideTable()!)).toEqual(wholeRange);
});

test('theSideTableFollowsThePeriodMovedToWithTheKeyboard', async () => {
  const user = await mountSplitCommits();
  await focusTheChart();

  await user.keyboard('{ArrowLeft}');

  expect(cellsOf(sideTable()!)).toEqual(february);
});

const dimmedSegments = () =>
  [...document.querySelectorAll('.chart .stack-segment[opacity]')].map((segment) =>
    segment.getAttribute('data-segment'),
  );

const repositoryRow = (name: string) => within(sideTable()!).getByRole('row', { name: new RegExp(name) });

test('clickingARepositoryRowDimsTheOtherSegmentsInEveryPeriod', async () => {
  const user = await mountSplitCommits();

  await user.click(repositoryRow('acme/api'));

  expect(dimmedSegments()).toEqual(['acme/web', 'acme/web']);
});

test('clickingTheIsolatedRepositoryAgainClearsIt', async () => {
  const user = await mountSplitCommits();
  await user.click(repositoryRow('acme/api'));

  await user.click(repositoryRow('acme/api'));

  expect(dimmedSegments()).toEqual([]);
});

test('aRepositoryCanBeIsolatedFromTheKeyboard', async () => {
  const user = await mountSplitCommits();
  const button = within(sideTable()!).getByRole('button', { name: 'acme/web' });
  button.focus();

  await user.keyboard('{Enter}');

  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect(dimmedSegments()).toEqual(['acme/api', 'acme/api']);
});
