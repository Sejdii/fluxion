import type { LocalCacheCoverage } from '@fluxion/pull-requests';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { LocalCacheStrip } from '@fluxion/pull-requests/web';
import { aLocalCacheCoverage, aLocalCacheSummary } from '#test/builders/local-cache.ts';

const months = ['2026-09', '2026-10', '2026-11'];

function coverage(app: string[], api: string[], inProgress = '2026-12'): LocalCacheCoverage {
  return aLocalCacheCoverage({
    months,
    inProgress,
    repositories: [
      { repository: 'github.com/acme/app', months, cached: app },
      { repository: 'github.com/acme/api', months, cached: api },
    ],
  });
}

function strip(view: LocalCacheCoverage, bytes = 3 * 1024 * 1024): string {
  return renderToStaticMarkup(
    <LocalCacheStrip
      coverage={view}
      summary={aLocalCacheSummary({ autoSave: true, bytes })}
      saving={false}
      error={null}
      onSave={() => undefined}
      onAutoSave={() => undefined}
    />,
  );
}

function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

test('aFullyCachedViewSaysOnlyTheMonthInProgressCameFromGitHub', () => {
  const html = strip(coverage(months, months));

  expect(text(html)).toContain('Loaded from local cache · only 2026-12 came from GitHub');
});

test('aViewWithoutAMonthInProgressShowsNone', () => {
  const html = strip({ ...coverage(months, months), inProgress: undefined });

  expect(text(html)).toContain('Loaded from local cache');
  expect(html).not.toContain('came from GitHub');
  expect(html).not.toContain('cache-cell-in-progress');
});

test('aPartlyCachedViewCountsTheCachedRepositoryMonths', () => {
  const html = strip(coverage(months, ['2026-11']));

  expect(text(html)).toContain('4/6 ended months from local cache, the rest from GitHub');
});

test('anUncachedViewSuggestsSavingTheRange', () => {
  const html = strip(coverage([], []));

  expect(text(html)).toContain('Everything came from GitHub · save this range to open it instantly next time');
});

test('aMonthCellIsFilledOnlyWhenEveryRepositoryHasItCached', () => {
  const html = strip(coverage(months, ['2026-11']));

  expect(html.match(/class="cache-cell[^"]*"/g)).toEqual([
    'class="cache-cell"',
    'class="cache-cell"',
    'class="cache-cell cache-cell-filled"',
    'class="cache-cell cache-cell-in-progress"',
  ]);
});

test('saveThisRangeIsOfferedOnlyWhenCoverageIsNotFull', () => {
  const offered = [coverage(months, []), coverage(months, months)].map((view) =>
    strip(view).includes('Save this range'),
  );

  expect(offered).toEqual([true, false]);
});

test('theStripShowsTheTotalSizeOnDisk', () => {
  const html = strip(coverage([], []), 5 * 1024 * 1024 + 300 * 1024);

  expect(text(html)).toContain('5.3 MB on disk');
});

test('anEmptyLocalCacheIsZeroKilobytesOnDisk', () => {
  const html = strip(coverage([], []), 0);

  expect(text(html)).toContain('0 KB on disk');
});
