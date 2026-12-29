import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aGitDashboard, aGitDashboardMetric, aGitDashboardRow } from '#test/builders/git-dashboard.ts';
import { aGroup } from '#test/builders/group.ts';
import { aSummary } from '#test/builders/summary.ts';
import { claude, drawer, manageAgentsFromSettings } from '#test/dom/agent-drawer.ts';
import { mountApp, renderApp } from '#test/dom/mount-app.tsx';
import { pending } from '#test/dom/pending.ts';
import { metricRow } from '#test/dom/rail.ts';
import { byGroup } from '#test/fake-source.ts';

const gitGroup = aGroup({
  id: 'git',
  label: 'Git history',
  noun: 'commits',
  options: ['includeAgents', 'onlyAuthor'],
  chartCount: 3,
});

test('theGitHistoryLoadingScreenShowsAsManyMetricsAsItHasCharts', async () => {
  const user = renderApp({
    dashboard: {
      groups: async () => [aGroup(), gitGroup],
      result: byGroup({ git: () => pending<never>().promise }),
    },
  });

  await user.click(await screen.findByRole('button', { name: /^Git history/ }));

  expect(screen.getAllByTestId('metric-placeholder')).toHaveLength(3);
});

function linesOf({ since, until }: GroupQuery) {
  const rows = ['2026-03', '2026-04'].map((period) => aGitDashboardRow({ period }));
  return aGitDashboard({
    range: { since, until },
    metrics: [aGitDashboardMetric({ id: 'linesChanged', rows })],
  });
}

function pointerAt(keys: string | undefined, clientX: number) {
  const target = document.querySelector('.chart .hover') as Element;
  return { ...(keys ? { keys } : {}), target, coords: { clientX } };
}

test('draggingAcrossAGitHistoryChartZoomsTheRange', async () => {
  const user = await mountApp({
    dashboard: { groups: async () => [gitGroup], result: byGroup({ git: async (query) => linesOf(query) }) },
  });

  await user.pointer([pointerAt('[MouseLeft>]', 100), pointerAt(undefined, 600), { keys: '[/MouseLeft]' }]);

  expect(await screen.findByRole('button', { name: 'Zoom out' })).toBeDefined();
  expect(await screen.findByText('2026-03-01 to 2026-04-30')).toBeDefined();
});

const agentCommits = aGitDashboard({
  metrics: [aGitDashboardMetric({ id: 'agentCommits', options: { onlyAuthor: false } })],
});

function commentsOf({ includeAgents = false }: GroupQuery) {
  const total = includeAgents ? 1 : 0;
  return aDashboard({
    metrics: [
      aDashboardMetric({ id: 'Comments', statistics: ['total'], singleValue: aSummary({ values: { total } }) }),
    ],
  });
}

const countAgents = () => within(drawer()).getByLabelText<HTMLInputElement>('Count agents as human reviewers');

function agentCommitShareOf({ onlyAuthor = false }: GroupQuery) {
  const share = onlyAuthor ? 25 : 50;
  const view = { kind: 'commitShare' as const, countLabel: 'Agent commits', valueLabel: 'Share' };
  return aGitDashboard({
    metrics: [
      aGitDashboardMetric({
        id: 'agentCommits',
        unit: 'share',
        statistics: ['share'],
        view,
        options: { onlyAuthor },
        singleValue: aSummary({ values: { share } }),
      }),
    ],
  });
}

test('theAgentCommitShareSwitchesBetweenItsModes', async () => {
  const user = await mountApp({
    dashboard: { groups: async () => [gitGroup], result: byGroup({ git: async (query) => agentCommitShareOf(query) }) },
  });
  const byDefault = metricRow('agentCommits').getAttribute('aria-label');

  await user.click(screen.getByRole('button', { name: 'Only author' }));
  await screen.findByRole('option', { name: /^agentCommits, 25%/ });
  await user.click(screen.getByRole('button', { name: 'Include co-authored' }));

  expect(await screen.findByRole('option', { name: /^agentCommits, 50%/ })).toBeDefined();
  expect(byDefault).toMatch(/^agentCommits, 50%/);
});

test('countingAgentsChosenOnGitHistoryAppliesToPullRequests', async () => {
  const user = renderApp({
    dashboard: {
      groups: async () => [aGroup(), gitGroup],
      agents: async () => [claude],
      result: byGroup({ git: async () => agentCommits, pr: async (query) => commentsOf(query) }),
    },
  });
  await user.click(await screen.findByRole('button', { name: /^Git history/ }));
  await user.click(await screen.findByRole('button', { name: 'Manage agents' }));
  await user.click(countAgents());
  await user.keyboard('{Escape}');

  await user.click(screen.getByRole('tab', { name: 'Pull requests' }));
  await screen.findByRole('option', { name: /^Comments/ });
  await manageAgentsFromSettings(user);

  expect(countAgents().checked).toBe(true);
  expect(metricRow('Comments').getAttribute('aria-label')).toMatch(/^Comments, 1,/);
});
