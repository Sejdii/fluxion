import { expect, test } from 'vitest';
import { createLocalCacheUseCases } from '../../src/domain/index.js';
import { dashboardOver, mergedOn, web, world } from './dashboard-world.js';

const april = { since: '2026-04-01', until: '2026-04-30' };

test('turningAutoSaveOnSavesTheMonthsTheDashboardHasFetched', async () => {
  const { ports, localCache } = world();
  await dashboardOver(ports).read('pr', { period: 'monthly', ...april });

  await createLocalCacheUseCases(ports).turnAutoSave(true);

  expect(localCache.savedPullRequests(web, april)).toEqual([mergedOn('2026-04-10')]);
});
