import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/core/src/index.js';
import { expect, test, type DashboardData } from './fixtures.js';
import { metricRow, openDashboard, recentPullRequests } from './pull-requests.js';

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
