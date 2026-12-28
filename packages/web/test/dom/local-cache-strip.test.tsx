import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { aDashboard, aDashboardMetric } from '#test/builders/dashboard.ts';
import { aLocalCacheCoverage, aLocalCachePanel, aLocalCacheSummary } from '#test/builders/local-cache.ts';
import { mountApp } from '#test/dom/mount-app.tsx';
import { byGroup } from '#test/fake-source.ts';

const uncached = aLocalCacheCoverage();
const cached = aLocalCacheCoverage({
  repositories: [{ repository: 'github.com/acme/app', months: ['2026-10'], cached: ['2026-10'] }],
});

async function mountedStrip({ autoSave }: { autoSave: boolean }) {
  const summary = aLocalCacheSummary({ autoSave });
  const user = await mountApp({
    dashboard: {
      result: byGroup({
        pr: async () =>
          aDashboard({
            metrics: [aDashboardMetric()],
            panels: [aLocalCachePanel(summary.autoSave ? cached : uncached)],
          }),
      }),
    },
    pullRequests: {
      localCache: async () => ({ ...summary }),
      turnAutoSave: async (on) => {
        summary.autoSave = on;
        return { ...summary };
      },
    },
  });
  const strip = screen.getByRole('status', { name: 'Local cache' });
  const autoSaveSwitch = await within(strip).findByRole<HTMLInputElement>('switch', { name: 'Auto-save' });
  return { user, strip, autoSaveSwitch };
}

test('theAutoSaveSwitchShowsTheSettingSharedWithTheCli', async () => {
  const { autoSaveSwitch } = await mountedStrip({ autoSave: true });

  expect(autoSaveSwitch.checked).toBe(true);
});

test('turningAutoSaveOnShowsTheMonthsItWrote', async () => {
  const { user, strip, autoSaveSwitch } = await mountedStrip({ autoSave: false });

  await user.click(autoSaveSwitch);

  expect(await within(strip).findByText('Loaded from local cache')).toBeDefined();
  expect(autoSaveSwitch.checked).toBe(true);
});
