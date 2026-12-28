import type { Locator, Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect, test, type DashboardData } from '#e2e/fixtures.ts';
import {
  HOUR_MS,
  metricRow,
  openDashboard,
  openSettings,
  recentPullRequests,
  waitingPullRequests,
} from '#e2e/pull-requests.ts';

function workedOnBy(login: string, pullRequest: PullRequestActivity): PullRequestActivity {
  return { ...pullRequest, commitAuthors: [{ login, email: `${login}@acme.dev` }] };
}

function mixedPullRequests(): PullRequestActivity[] {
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

test('theAgentPrShareFollowsTheEditedAgentList', async ({ page, data }) => {
  await openAgentPrShare(page, data);
  await page.getByRole('button', { name: 'Manage agents' }).click();

  await page.getByLabel('GitHub login or commit email').fill('our-agent');
  await page.getByRole('button', { name: 'Add agent' }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('40%');

  await page.getByRole('button', { name: 'Disable claude', exact: true }).click();
  await expect(metricRow(page, 'Agent PR share')).toContainText('20%');
});

function answeredByAnAgentFirst(): PullRequestActivity[] {
  return waitingPullRequests([10, 10, 10, 10, 10]).map((pullRequest) => ({
    ...pullRequest,
    comments: [
      {
        actor: new Account('claude', false),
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
