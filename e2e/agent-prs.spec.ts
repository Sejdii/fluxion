import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/core/src/index.js';
import { expect, test, type DashboardData } from './fixtures.js';
import { HOUR_MS, metricRow, openDashboard, recentPullRequests, waitingPullRequests } from './pull-requests.js';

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
  await page.getByRole('button', { name: 'Agent list' }).click();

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

test('includeAgentsIsOneSwitchSharedByTheMetricsThatAcceptIt', async ({ page, data }) => {
  await data.setPullRequests(answeredByAnAgentFirst());
  await openDashboard(page);
  const includeAgents = page.getByRole('button', { name: 'Include agents' });
  await expect(metricRow(page, 'Review waiting time')).toContainText('10h');
  await metricRow(page, 'Comments').click();
  await expect(metricRow(page, 'Comments')).toContainText('0');

  await includeAgents.click();

  await expect(metricRow(page, 'Comments')).toContainText('1');
  await expect(metricRow(page, 'Review waiting time')).toContainText('1.0h');
  await metricRow(page, 'Review waiting time').click();
  await expect(includeAgents).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Agent list' })).toBeVisible();
  await metricRow(page, 'PR size').click();
  await expect(includeAgents).toHaveCount(0);
});
