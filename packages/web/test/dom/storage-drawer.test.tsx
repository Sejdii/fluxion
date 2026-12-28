import type { LocalCacheStorage, RepositoryUsage } from '@fluxion/pull-requests';
import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aLocalCachePanel, aLocalCacheStorage } from '#test/builders/local-cache.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

function usage(name: string, months: number): RepositoryUsage {
  return {
    repository: { host: 'github.com', owner: 'acme', name },
    months,
    cachedMonths: [{ month: '2026-10', bytes: 4096, outdated: false }],
    bytes: 4096,
    outdatedMonths: 0,
    former: false,
  };
}

const cached: LocalCacheStorage = aLocalCacheStorage({
  bytes: 8192,
  months: 3,
  repositories: [usage('api', 2), usage('app', 1)],
});

const shown = aDashboard({ metrics: [aDashboardMetric()], panels: [aLocalCachePanel()] });

async function openedDrawer() {
  const user = await mountApp({
    dashboard: { result: byGroup({ pr: async () => shown }) },
    pullRequests: { storage: async () => cached, deleteAll: async () => aLocalCacheStorage() },
  });
  await user.click(screen.getByRole('button', { name: 'Storage' }));
  const drawer = screen.getByRole('dialog', { name: 'Local cache storage' });
  await within(drawer).findByRole('region', { name: 'github.com/acme/api' });
  return { user, drawer };
}

const openDrawer = () => screen.queryByRole('dialog', { name: 'Local cache storage' });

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

  expect(openDrawer()).toBeNull();
});

test('escapeClosesTheDrawer', async () => {
  const { user } = await openedDrawer();

  await user.keyboard('{Escape}');

  expect(openDrawer()).toBeNull();
});

test('aClickOnTheScrimClosesTheDrawer', async () => {
  const { user } = await openedDrawer();

  await user.click(screen.getByTestId('scrim'));

  expect(openDrawer()).toBeNull();
});

test('cancellingDeleteAllKeepsEverything', async () => {
  const { user, drawer } = await openedDrawer();
  await user.click(within(drawer).getByRole('button', { name: 'Delete all…' }));

  await user.click(within(drawer).getByRole('button', { name: 'Cancel' }));

  expect(within(drawer).getByRole('button', { name: 'Delete all…' })).toBeDefined();
  expect(drawer.textContent).toContain('3 months in 2 repositories');
});

test('confirmingDeleteAllEmptiesTheDrawer', async () => {
  const { user, drawer } = await openedDrawer();
  await user.click(within(drawer).getByRole('button', { name: 'Delete all…' }));
  expect(drawer.textContent).toContain('Migration exports are kept.');

  await user.click(within(drawer).getByRole('button', { name: 'Delete all' }));

  expect(await within(drawer).findByText('Nothing cached yet. Turn on auto-save or save a range.')).toBeDefined();
});
