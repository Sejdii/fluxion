import type { Locator, Page } from '@playwright/test';
import { Account, type PullRequestActivity } from '@fluxion/pull-requests';
import { expect } from '#e2e/fixtures.ts';

export const HOUR_MS = 60 * 60 * 1000;

function pullRequest(number: number, mergedAgoMs: number, lines: number): PullRequestActivity {
  const mergedAt = new Date(Date.now() - mergedAgoMs);
  return {
    number,
    author: new Account('ann', false),
    createdAt: new Date(mergedAt.getTime() - HOUR_MS).toISOString(),
    state: 'merged',
    mergedAt: mergedAt.toISOString(),
    additions: lines,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
  };
}

export function recentPullRequests(sizes: number[]): PullRequestActivity[] {
  return sizes.map((lines, index) => pullRequest(index + 1, HOUR_MS, lines));
}

export function waitingPullRequests(waitingHours: number[]): PullRequestActivity[] {
  return waitingHours.map((hours, index) => {
    const merged = pullRequest(index + 1, HOUR_MS, 10);
    return { ...merged, createdAt: new Date(Date.parse(merged.mergedAt) - hours * HOUR_MS).toISOString() };
  });
}

interface ReviewedPullRequest {
  lines: number;
  waitingHours: number;
  totalHours: number;
}

export function reviewedPullRequests(reviewed: ReviewedPullRequest[]): PullRequestActivity[] {
  return reviewed.map(({ lines, waitingHours, totalHours }, index) => {
    const merged = pullRequest(index + 1, HOUR_MS, lines);
    const readyAt = Date.parse(merged.mergedAt) - totalHours * HOUR_MS;
    const respondedAt = new Date(readyAt + waitingHours * HOUR_MS).toISOString();
    return {
      ...merged,
      createdAt: new Date(readyAt).toISOString(),
      comments: [{ actor: new Account('bob', false), at: respondedAt }],
    };
  });
}

export function metricRow(page: Page, name: string) {
  return page.getByRole('option', { name: new RegExp(`^${name}`) });
}

export async function openDashboard(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('option').first()).toBeVisible();
}

export async function openSettings(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: 'Settings', exact: true });
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(page.getByRole('region', { name: 'Settings' })).toBeVisible();
}

export async function enableWorkSchedule(page: Page): Promise<Locator> {
  await openSettings(page);
  await page.getByRole('button', { name: 'Edit work schedule' }).click();
  const dialog = page.getByRole('dialog', { name: 'Work schedule' });
  await dialog.getByRole('checkbox', { name: 'Use a work schedule' }).check();
  return dialog;
}

export async function holdRequests(page: Page, url: string): Promise<() => void> {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(url, async (route) => {
    await gate;
    await route.continue();
  });
  return () => release();
}
