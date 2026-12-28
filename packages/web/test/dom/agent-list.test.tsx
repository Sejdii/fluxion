import type { AgentEntry } from '@fluxion/people';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { GroupQuery } from '#src/query.ts';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aSummary } from '#test/builders/summary.ts';
import { fixToday } from '#test/dom/fixed-today.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { applyButton, openSettings, settingsPanel } from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

fixToday('2026-05-20T15:00:00Z');

const claude: AgentEntry = { entry: 'claude', builtIn: true, disabled: false };

function dashboardFor({ period, workSchedule, onlyAuthor = false, includeAgents = false }: GroupQuery) {
  return aDashboard({
    period,
    ...(workSchedule && workSchedule !== 'off' ? { workSchedule: { ...workSchedule, days: ['mon'] } } : {}),
    metrics: [
      aDashboardMetric({
        id: 'Comments',
        unit: 'comments',
        statistics: ['total'],
        options: { includeAgents },
        singleValue: aSummary({ values: { total: includeAgents ? 1 : 0 } }),
      }),
      aDashboardMetric({
        id: 'Agent PR share',
        unit: 'share',
        statistics: ['share'],
        options: { onlyAuthor },
        singleValue: aSummary({ values: { share: onlyAuthor ? 0 : 20 } }),
      }),
      aDashboardMetric({ id: 'PRs merged', unit: 'PRs', statistics: ['total'] }),
    ],
  });
}

async function mounted() {
  return mountApp({
    dashboard: {
      agents: async () => [claude],
      result: byGroup({ pr: async (query) => dashboardFor(query) }),
    },
  });
}

const metricRow = (name: string) => screen.getByRole('option', { name: new RegExp(`^${name}`) });

const drawer = () => screen.getByRole('dialog', { name: 'Agent list' });
const shownDrawer = () => screen.queryByRole('dialog', { name: 'Agent list' });

async function manageAgentsFromSettings(user: Awaited<ReturnType<typeof mounted>>) {
  await openSettings(user);
  await user.click(within(settingsPanel()!).getByRole('button', { name: 'Manage agents' }));
}

test('theAgentPrShareSwitchesBetweenItsModes', async () => {
  const user = await mounted();
  await user.click(metricRow('Agent PR share'));
  const byDefault = metricRow('Agent PR share').getAttribute('aria-label');

  await user.click(screen.getByRole('button', { name: 'Only author' }));
  await screen.findByRole('option', { name: /^Agent PR share, 0%/ });
  await user.click(screen.getByRole('button', { name: 'Include co-authored' }));

  expect(await screen.findByRole('option', { name: /^Agent PR share, 20%/ })).toBeDefined();
  expect(byDefault).toMatch(/^Agent PR share, 20%/);
});

test('theSettingsButtonOpensTheAgentListOnAMetricThatDoesNotReadAgents', async () => {
  const user = await mounted();
  await user.click(metricRow('PRs merged'));
  const offered = screen.queryByRole('button', { name: 'Manage agents' });

  await manageAgentsFromSettings(user);

  expect(offered).toBeNull();
  expect(settingsPanel()).toBeNull();
  expect(document.activeElement).toBe(within(drawer()).getByRole('button', { name: 'Close' }));
});

async function openedDrawer() {
  const user = await mounted();
  await user.click(metricRow('Agent PR share'));
  await user.click(screen.getByRole('button', { name: 'Manage agents' }));
  return user;
}

test('theCloseButtonClosesTheAgentList', async () => {
  const user = await openedDrawer();

  await user.click(within(drawer()).getByRole('button', { name: 'Close' }));

  expect(shownDrawer()).toBeNull();
});

test('escapeClosesTheAgentList', async () => {
  const user = await openedDrawer();

  await user.keyboard('{Escape}');

  expect(shownDrawer()).toBeNull();
});

test('aClickOutsideClosesTheAgentList', async () => {
  const user = await openedDrawer();

  await user.click(screen.getByTestId('scrim'));

  expect(shownDrawer()).toBeNull();
});

async function countedAgentsWithUnappliedSettings() {
  const user = await mounted();
  await openSettings(user);
  await user.click(screen.getByLabelText('Measure in working time'));
  await manageAgentsFromSettings(user);
  await user.click(within(drawer()).getByLabelText('Count agents as human reviewers'));
  await screen.findByRole('option', { name: /^Comments, 1,/ });
  await user.keyboard('{Escape}');
  await openSettings(user);
  return user;
}

test('unappliedSettingsSurviveAChangeInTheAgentList', async () => {
  await countedAgentsWithUnappliedSettings();

  expect(screen.getByLabelText<HTMLInputElement>('Measure in working time').checked).toBe(true);
});

test('applyingSettingsKeepsTheChoiceToCountAgents', async () => {
  const user = await countedAgentsWithUnappliedSettings();

  await user.click(applyButton());

  expect(await screen.findByText(/^working time:/)).toBeDefined();
  expect(metricRow('Comments').getAttribute('aria-label')).toMatch(/^Comments, 1,/);
});
