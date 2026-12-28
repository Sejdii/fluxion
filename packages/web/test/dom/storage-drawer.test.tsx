import type { LocalCacheStorage } from '@fluxion/pull-requests';
import type { PullRequestsSource } from '@fluxion/pull-requests/web';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aLocalCachePanel, aLocalCacheStorage, aRepositoryUsage } from '#test/builders/local-cache.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const cached: LocalCacheStorage = aLocalCacheStorage({
  bytes: 8192,
  months: 3,
  repositories: [aRepositoryUsage('api', 2), aRepositoryUsage('app')],
});

const shown = aDashboard({ metrics: [aDashboardMetric()], panels: [aLocalCachePanel()] });

const deleteAll = async () => aLocalCacheStorage();

async function openedDrawer(pullRequests: Partial<PullRequestsSource> = {}) {
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async () => shown }) },
    pullRequests: { storage: async () => cached, ...pullRequests },
  });
  await user.click(screen.getByRole('button', { name: 'Storage' }));
  const drawer = screen.getByRole('dialog', { name: 'Local cache storage' });
  await within(drawer).findByRole('region', { name: 'github.com/acme/api' });
  return { user, drawer };
}

const shownDrawer = () => screen.queryByRole('dialog', { name: 'Local cache storage' });

test('theDrawerShowsTheTotalAndOneSectionPerRepository', async () => {
  const { drawer } = await openedDrawer();

  const sections = within(drawer).getAllByRole('region');

  expect(drawer.textContent).toContain('3 months in 2 repositories');
  expect(sections.map((section) => section.getAttribute('aria-label'))).toEqual([
    'github.com/acme/api',
    'github.com/acme/app',
  ]);
  expect(sections[0]?.textContent).toContain('2 mo');
  expect(sections[1]?.textContent).toContain('1 mo');
});

test('theCloseButtonClosesTheDrawer', async () => {
  const { user, drawer } = await openedDrawer();

  await user.click(within(drawer).getByRole('button', { name: 'Close' }));

  expect(shownDrawer()).toBeNull();
});

test('escapeClosesTheDrawer', async () => {
  const { user } = await openedDrawer();

  await user.keyboard('{Escape}');

  expect(shownDrawer()).toBeNull();
});

test('aClickOnTheScrimClosesTheDrawer', async () => {
  const { user } = await openedDrawer();

  await user.click(screen.getByTestId('scrim'));

  expect(shownDrawer()).toBeNull();
});

test('deleteAllAsksFirstAndSaysMigrationExportsAreKept', async () => {
  const { user, drawer } = await openedDrawer();

  await user.click(within(drawer).getByRole('button', { name: 'Delete all…' }));

  expect(drawer.textContent).toContain('Migration exports are kept.');
});

test('cancellingDeleteAllKeepsEverything', async () => {
  const { user, drawer } = await openedDrawer({ deleteAll });
  await user.click(within(drawer).getByRole('button', { name: 'Delete all…' }));

  await user.click(within(drawer).getByRole('button', { name: 'Cancel' }));

  expect(within(drawer).getByRole('button', { name: 'Delete all…' })).toBeDefined();
  expect(drawer.textContent).toContain('3 months in 2 repositories');
});

test('confirmingDeleteAllEmptiesTheDrawer', async () => {
  const { user, drawer } = await openedDrawer({ deleteAll });
  await user.click(within(drawer).getByRole('button', { name: 'Delete all…' }));

  await user.click(within(drawer).getByRole('button', { name: 'Delete all' }));

  expect(await within(drawer).findByText('Nothing cached yet. Turn on auto-save or save a range.')).toBeDefined();
});
