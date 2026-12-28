import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { mountApp, renderApp } from '#test/dom/mount-app.tsx';
import { selectedRow } from '#test/dom/rail.ts';
import { dateInput, openSettings, periodButton } from '#test/dom/settings-panel.ts';
import { byGroup } from '#test/fake-source.ts';

const RATE_LIMIT_MESSAGE =
  'acme/app: GitHub rate limit is too low to fetch the next page (3 remaining). It resets at 2026-03-20T11:00:00Z';

const rateLimited = () => Promise.reject(new Error(RATE_LIMIT_MESSAGE));

const shown = aDashboard({ metrics: [aDashboardMetric()] });

async function rateLimitedOnRefresh() {
  let limited = false;
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async () => (limited ? rateLimited() : shown) }) },
  });
  limited = true;
  await user.click(screen.getByRole('button', { name: 'Refresh' }));
  return user;
}

test('rateLimitOnFirstLoadShowsTheMessageWithTheResetTime', async () => {
  const user = renderApp({ dashboard: { result: byGroup({ pr: rateLimited }) } });

  const alert = await screen.findByRole('alert');
  await openSettings(user);

  expect(alert.textContent).toBe(RATE_LIMIT_MESSAGE);
  expect(dateInput('From').matches(':disabled')).toBe(false);
  expect(screen.getByRole('button', { name: 'Retry' })).toBeDefined();
});

test('rateLimitAfterRefreshShowsOnlyTheErrorWithRetryAndEnabledControls', async () => {
  await rateLimitedOnRefresh();

  const alert = await screen.findByRole('alert');

  expect(alert.textContent).toBe(RATE_LIMIT_MESSAGE);
  expect(screen.getByRole('button', { name: 'Retry' })).toBeDefined();
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  expect(periodButton('Month').matches(':disabled')).toBe(false);
});

test('emptyRangeShowsNoChart', async () => {
  await mountApp({
    dashboard: { result: byGroup({ pr: async () => aDashboard({ n: 0, metrics: [aDashboardMetric()] }) }) },
  });

  expect(screen.getByText('No merged PRs in this range')).toBeDefined();
  expect(document.querySelector('.chart')).toBeNull();
});

test('defaultsAreMonthlyAndTheFirstMetric', async () => {
  const metrics = [aDashboardMetric({ id: 'first' }), aDashboardMetric({ id: 'second' })];

  await mountApp({ dashboard: { result: byGroup({ pr: async () => aDashboard({ metrics }) }) } });

  expect(periodButton('Month').getAttribute('aria-pressed')).toBe('true');
  expect(selectedRow().textContent).toContain('first');
});
