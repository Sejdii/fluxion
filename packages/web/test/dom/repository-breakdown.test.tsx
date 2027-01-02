import { screen, within } from '@testing-library/react';
import type { userEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { aSummary } from '#test/builders/summary.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const gitGroup = aGroup({ id: 'git', label: 'Git history', noun: 'commits' });

const names = (count: number) => Array.from({ length: count }, (_, index) => `acme/repo${index + 1}`);

function commitsSplitInto(repositories: string[] | undefined) {
  const parts = repositories?.map((_, index) => (index === 0 ? 3 : index === 1 ? 1 : 0));
  const split = parts ? { parts } : {};
  return aGitDashboard({
    metrics: [
      aGitDashboardMetric({
        ...(repositories ? { breakdown: { repositories } } : {}),
        rows: [aGitDashboardRow({ period: '2026-03', values: { total: 4 }, ...split })],
        singleValue: aSummary({ n: 4, values: { total: 4 }, ...split }),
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
    ['Whole range', '4', ''],
    ['acme/web', '0', '0%'],
    ['acme/docs', '1', '25%'],
    ['acme/api', '3', '75%'],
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

test('moreThanSevenRepositoriesHaveNoSwitch', async () => {
  await mountCommits(names(8));

  expect(byRepository()).toBeNull();
});

test('aMetricWithoutABreakdownHasNoSwitch', async () => {
  await mountCommits(undefined);

  expect(byRepository()).toBeNull();
});
