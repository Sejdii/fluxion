import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import { drag, shownRange } from '#e2e/chart-drag.ts';
import { repository } from '#e2e/fixtures.ts';
import { holdRequests } from '#e2e/pull-requests.ts';
import { startInMemoryDashboard, type InMemoryDashboard } from '#e2e/in-memory-dashboard.ts';
import { resolve } from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;

const ANN = { authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
const AUTHORS: Pick<CommitActivity, 'authorEmail' | 'coAuthorEmails'>[] = [
  { authorEmail: '198982749+Copilot@users.noreply.github.com', coAuthorEmails: [] },
  { authorEmail: 'ann@acme.dev', coAuthorEmails: ['noreply@anthropic.com'] },
  ANN,
  ANN,
];

function commitsPerMonth(additions: number[]) {
  return additions.map((lines, index) => ({
    ...(AUTHORS[index % AUTHORS.length] as Pick<CommitActivity, 'authorEmail' | 'coAuthorEmails'>),
    committedAt: new Date(Date.now() - (additions.length - index) * 30 * DAY_MS).toISOString(),
    additions: lines,
    deletions: 1,
    isRevert: false,
  }));
}

const test = base.extend<{ dashboard: InMemoryDashboard }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires object destructuring for fixture dependencies
  dashboard: async ({}, use) => {
    const history = new InMemoryGitHistorySource();
    history.set(resolve(process.cwd(), repository.name), commitsPerMonth([10, 20, 30, 40, 50, 60, 70, 80]));
    const dashboard = await startInMemoryDashboard([repository], [], history);
    await use(dashboard);
    await dashboard.close();
  },
  baseURL: async ({ dashboard }, use) => {
    await use(dashboard.url);
  },
});

test('gitHistoryHasFiveChartsWhoseSwitchesChangeWhatIsDrawnWithoutARequest', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await expect(page.getByRole('img', { name: 'Lines changed per period' })).toBeVisible();
  const rail = page.getByRole('listbox', { name: 'Metrics' });
  await expect(rail.getByRole('option')).toHaveCount(5);
  await expect(rail.getByRole('option', { selected: true })).toHaveText(/Lines changed/);
  expect(requests.some((path) => path.startsWith('/api/git/jobs'))).toBe(true);
  expect(requests.some((path) => path.startsWith('/api/pr'))).toBe(false);
  const before = requests.length;

  const lines = page.getByRole('group', { name: 'Lines' });
  const statistic = page.getByRole('group', { name: 'Statistic' });
  await lines.getByRole('button', { name: 'Deleted' }).click();
  await statistic.getByRole('button', { name: 'Daily rate' }).click();
  await expect(page.getByRole('img', { name: 'Daily rate of lines deleted per period' })).toBeVisible();
  await rail.getByRole('option', { name: /^Commits/ }).click();
  await expect(page.getByRole('img', { name: 'Commits per period' })).toBeVisible();
  await expect(lines).toHaveCount(0);
  await rail.getByRole('option', { name: /^Lines changed/ }).click();
  await expect(page.getByRole('img', { name: 'Daily rate of lines deleted per period' })).toBeVisible();
  expect(requests).toHaveLength(before);
});

test('theGitHistoryLoadingScreenShowsAsManyMetricsAsTheRail', async ({ page }) => {
  const release = await holdRequests(page, '**/api/git/jobs?*');
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  await expect(page.getByRole('status')).toBeVisible();
  const placeholders = await page.getByTestId('metric-placeholder').count();

  release();

  await expect(page.getByRole('option')).toHaveCount(placeholders);
});

async function openAgentCommitShare(page: Page): Promise<Locator> {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  const share = page.getByRole('listbox', { name: 'Metrics' }).getByRole('option', { name: /^Agent commit share/ });
  await share.click();
  await expect(share).toContainText('50%');
  return share;
}

test('theAgentCommitShareSwitchesBetweenItsModes', async ({ page }) => {
  const share = await openAgentCommitShare(page);

  await page.getByRole('button', { name: 'Only author' }).click();
  await expect(share).toContainText('25%');

  await page.getByRole('button', { name: 'Include co-authored' }).click();
  await expect(share).toContainText('50%');
});

test('theAgentCommitShareFollowsTheEditedAgentList', async ({ page }) => {
  const share = await openAgentCommitShare(page);
  await page.getByRole('button', { name: 'Manage agents' }).click();

  await page.getByRole('button', { name: 'Disable noreply@anthropic.com', exact: true }).click();

  await expect(share).toContainText('25%');
});

test('countingAgentsChosenOnGitHistoryAppliesToPullRequests', async ({ page }) => {
  await openAgentCommitShare(page);
  await page.getByRole('button', { name: 'Manage agents' }).click();
  const checkbox = page.getByRole('dialog', { name: 'Agent list' }).getByLabel('Count agents as human reviewers');

  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: /Pull requests/ }).click();
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('region', { name: 'Settings' }).getByRole('button', { name: 'Manage agents' }).click();

  await expect(checkbox).toBeChecked();
});

test('draggingAcrossAGitHistoryChartZoomsTheRange', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  const range = shownRange(page);
  const before = await range.innerText();

  await drag(page, 3, 9);

  await expect(range).not.toHaveText(before);
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();
});

test('totalLinesFollowsLinesChangedAndShowsItsNetChange', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Git history/ }).click();
  const rail = page.getByRole('listbox', { name: 'Metrics' });
  await expect(rail.getByRole('option').nth(1)).toHaveAccessibleName(/^Total lines, 352/);

  await rail.getByRole('option', { name: /^Total lines/ }).click();

  await expect(page.getByRole('img', { name: 'Total lines per period' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Net change' })).toBeVisible();
});
