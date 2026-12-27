import type { Page } from '@playwright/test';
import type { FetchedPullRequest } from '../packages/pull-requests/src/domain/index.js';
import { expect } from './fixtures.js';

export const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const EARLIER_RANGE_AGO_MS = 400 * DAY_MS;

function pullRequest(number: number, mergedAgoMs: number, lines: number, commentCount = 0): FetchedPullRequest {
  const mergedAt = new Date(Date.now() - mergedAgoMs);
  return {
    number,
    author: { login: 'ann', isBot: false },
    createdAt: new Date(mergedAt.getTime() - HOUR_MS).toISOString(),
    mergedAt: mergedAt.toISOString(),
    additions: lines,
    deletions: 0,
    draftEvents: [],
    comments: Array.from({ length: commentCount }, () => ({
      actor: { login: 'bob', isBot: false },
      at: mergedAt.toISOString(),
    })),
    reviewComments: [],
    reviews: [],
  };
}

export function recentPullRequests(sizes: number[]): FetchedPullRequest[] {
  return sizes.map((lines, index) => pullRequest(index + 1, HOUR_MS, lines));
}

export function waitingPullRequests(waitingHours: number[]): FetchedPullRequest[] {
  return waitingHours.map((hours, index) => {
    const merged = pullRequest(index + 1, HOUR_MS, 10);
    return { ...merged, createdAt: new Date(Date.parse(merged.mergedAt ?? '') - hours * HOUR_MS).toISOString() };
  });
}

interface ReviewedPullRequest {
  lines: number;
  waitingHours: number;
  totalHours: number;
}

export function reviewedPullRequests(reviewed: ReviewedPullRequest[]): FetchedPullRequest[] {
  return reviewed.map(({ lines, waitingHours, totalHours }, index) => {
    const merged = pullRequest(index + 1, HOUR_MS, lines);
    const readyAt = Date.parse(merged.mergedAt ?? '') - totalHours * HOUR_MS;
    const respondedAt = new Date(readyAt + waitingHours * HOUR_MS).toISOString();
    return {
      ...merged,
      createdAt: new Date(readyAt).toISOString(),
      comments: [{ actor: { login: 'bob', isBot: false }, at: respondedAt }],
    };
  });
}

export function monthlyPullRequests(sizesOldestFirst: number[]): FetchedPullRequest[] {
  const months = sizesOldestFirst.length;
  return sizesOldestFirst.flatMap((lines, month) =>
    Array.from({ length: 5 }, (_, index) => pullRequest(month * 10 + index + 1, (months - month) * 30 * DAY_MS, lines)),
  );
}

export function earlierPullRequests(sizes: number[]): FetchedPullRequest[] {
  return sizes.map((lines, index) => pullRequest(100 + index, EARLIER_RANGE_AGO_MS, lines));
}

export function metricRow(page: Page, name: string) {
  return page.getByRole('option', { name: new RegExp(`^${name}`) });
}

export async function openDashboard(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('option').first()).toBeVisible();
}

export function commentedPullRequests(commentCounts: number[]): FetchedPullRequest[] {
  return commentCounts.map((count, index) => pullRequest(index + 1, HOUR_MS, 10, count));
}

export async function openSettings(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: 'Settings', exact: true });
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(page.getByRole('region', { name: 'Settings' })).toBeVisible();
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
