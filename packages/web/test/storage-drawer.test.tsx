import type { LocalCacheCoverage } from '@fluxion/pull-requests';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { aDashboard } from '#test/builders/dashboard.ts';
import { aLocalCacheCoverage, aLocalCachePanel, aLocalCacheStorage } from '#test/builders/local-cache.ts';
import { pullRequestsOver } from '#test/builders/products.ts';

const storage = aLocalCacheStorage({
  repositories: [
    {
      repository: { host: 'github.com', owner: 'acme', name: 'app' },
      months: 1,
      cachedMonths: [{ month: '2026-10', bytes: 4096, outdated: false }],
      bytes: 4096,
      outdatedMonths: 0,
      former: false,
    },
  ],
});

async function drawer(coverage: LocalCacheCoverage): Promise<string> {
  const { products, cache } = pullRequestsOver({ storage: async () => storage });
  products[0]!.session!({ asked: () => null, forget: () => undefined });
  cache().openStorage();
  await new Promise((resolve) => setImmediate(resolve));
  const Overlay = cache().Overlay!;
  return renderToStaticMarkup(<Overlay results={[aDashboard({ panels: [aLocalCachePanel(coverage)] })]} />);
}

test('theStorageDrawerShowsTheMonthInProgressOfTheView', async () => {
  const html = await drawer(aLocalCacheCoverage({ inProgress: '2026-11' }));

  expect(html).toContain('2026-11: in progress, never cached');
});

test('theStorageDrawerShowsNoMonthInProgressWhenTheViewHasNone', async () => {
  const html = await drawer(aLocalCacheCoverage({ inProgress: undefined }));

  expect(html).toContain('2026-10: saved');
  expect(html).not.toContain('in progress, never cached');
});
