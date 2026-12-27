import type { Locator, Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect, test, type DashboardData } from './fixtures.js';
import {
  HOUR_MS,
  metricRow,
  openDashboard,
  openSettings,
  recentPullRequests,
  waitingPullRequests,
} from './pull-requests.js';

function workedOnBy(login: string, pullRequest: FetchedPullRequest): FetchedPullRequest {
  return { ...pullRequest, commitAuthors: [{ login, email: `${login}@acme.dev` }] };
}

function mixedPullRequests(): FetchedPullRequest[] {
  const authors = ['claude', 'our-agent', 'ann', 'ann', 'ann'];
  return recentPullRequests([10, 20, 30, 40, 50]).map((pullRequest, index) =>
    workedOnBy(authors[index] as string, pullRequest),
  );
}

async function openAgentPrShare(page: Page, data: DashboardData): Promise<void> {
  await data.setPullRequests(mixedPullRequests());
  await openDashboard(page);
  await metricRow(page, 'Agent PR share').click();
}

test('theAgentPrShareSwitchesBetweenItsModes', async ({ page, data }) => {
  await openAgentPrShare(page, data);
  await expect(metricRow(page, 'Agent PR share')).toContainText('20%');

  await page.getByRole('button', { name: 'Only author' }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('0%');

  await page.getByRole('button', { name: 'Include co-authored' }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('20%');
});

test('theAgentPrShareFollowsTheEditedAgentList', async ({ page, data }) => {
  await openAgentPrShare(page, data);
  await page.getByRole('button', { name: 'Manage agents' }).click();

  await page.getByLabel('GitHub login or commit email').fill('our-agent');
  await page.getByRole('button', { name: 'Add agent' }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('40%');

  await page.getByRole('button', { name: 'Disable claude', exact: true }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('20%');
});

function answeredByAnAgentFirst(): FetchedPullRequest[] {
  return waitingPullRequests([10, 10, 10, 10, 10]).map((pullRequest) => ({
    ...pullRequest,
    comments: [
      {
        actor: { login: 'claude', isBot: false },
        at: new Date(Date.parse(pullRequest.createdAt) + HOUR_MS).toISOString(),
      },
    ],
  }));
}

function agentListDrawer(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Agent list' });
}

function agentsCheckbox(page: Page): Locator {
  return agentListDrawer(page).getByLabel('Count agents as human reviewers');
}

async function manageAgentsFromSettings(page: Page): Promise<void> {
  await openSettings(page);
  await page.getByRole('region', { name: 'Settings' }).getByRole('button', { name: 'Manage agents' }).click();
}

test('countingAgentsAsReviewersIsOneSettingForEveryMetricItAffects', async ({ page, data }) => {
  await data.setPullRequests(answeredByAnAgentFirst());
  await openDashboard(page);
  await expect(metricRow(page, 'Review waiting time')).toContainText('10h');
  await expect(metricRow(page, 'Comments')).toContainText('0');

  await manageAgentsFromSettings(page);
  await agentsCheckbox(page).check();

  await expect(metricRow(page, 'Comments')).toContainText('1');
  await expect(metricRow(page, 'Review waiting time')).toContainText('1.0h');
  await expect(agentListDrawer(page)).toBeVisible();
});

test('theSettingsButtonOpensTheAgentListOnAMetricThatDoesNotReadAgents', async ({ page, data }) => {
  await data.setPullRequests(mixedPullRequests());
  await openDashboard(page);
  await metricRow(page, 'PRs merged').click();
  await expect(page.getByRole('button', { name: 'Manage agents' })).toBeHidden();

  await manageAgentsFromSettings(page);

  await expect(agentListDrawer(page)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Settings' })).toBeHidden();
  await expect(agentListDrawer(page).getByRole('button', { name: 'Close' })).toBeFocused();
});

test('theAgentListClosesWithItsButtonEscapeAndAClickOutside', async ({ page, data }) => {
  await openAgentPrShare(page, data);
  const open = () => page.getByRole('button', { name: 'Manage agents' }).click();

  await open();
  await agentListDrawer(page).getByRole('button', { name: 'Close' }).click();
  await expect(agentListDrawer(page)).toBeHidden();
  await open();
  await page.keyboard.press('Escape');
  await expect(agentListDrawer(page)).toBeHidden();
  await open();
  await page.getByTestId('scrim').click({ position: { x: 5, y: 5 } });
  await expect(agentListDrawer(page)).toBeHidden();
});

async function countAgentsWithUnappliedSettings(page: Page, data: DashboardData): Promise<void> {
  await data.setPullRequests(answeredByAnAgentFirst());
  await openDashboard(page);
  await openSettings(page);
  await page.getByLabel('Measure in working time').check();
  await manageAgentsFromSettings(page);
  await agentsCheckbox(page).check();
  await expect(metricRow(page, 'Comments')).toContainText('1');
  await page.keyboard.press('Escape');
  await openSettings(page);
}

test('unappliedSettingsSurviveAChangeInTheAgentList', async ({ page, data }) => {
  await countAgentsWithUnappliedSettings(page, data);

  await expect(page.getByLabel('Measure in working time')).toBeChecked();
});

test('applyingSettingsKeepsTheChoiceToCountAgents', async ({ page, data }) => {
  await countAgentsWithUnappliedSettings(page, data);

  await page.getByRole('button', { name: 'Apply' }).click();

  await expect(page.getByText(/^working time:/)).toBeVisible();
  await expect(metricRow(page, 'Comments')).toContainText('1');
});
