import type { Panel } from '../../metrics/panel.js';
import { mapWithConcurrency } from '../../caching/concurrency.js';
import { localCacheSlotsOf, monthOf, monthsOfRange, type LocalCacheSlot } from '../../caching/ended-months.js';
import type { LocalCacheReader } from '../../caching/local-cache.js';
import type { DateRange } from '../../calendar/date-range.js';
import { isoDate } from '../../calendar/dates.js';
import { locationName } from '../../repositories/location.js';
import type { SelectedHistory } from '../../repositories/selected-history.js';

export interface RepositoryCoverage {
  repository: string;
  months: string[];
  cached: string[];
}

export interface LocalCacheCoverage {
  months: string[];
  inProgress: string | null;
  repositories: RepositoryCoverage[];
}

export interface LocalCachePanel extends Panel {
  kind: 'local-cache';
  coverage: LocalCacheCoverage;
}

const MAX_CONCURRENT_READS = 3;

interface CheckedSlot {
  repository: string;
  month: string;
  cached: boolean;
}

async function checked(localCache: LocalCacheReader, slot: LocalCacheSlot): Promise<CheckedSlot> {
  const entry = await localCache.read(slot.location, slot.days);
  return { repository: locationName(slot.location), month: monthOf(slot.month), cached: entry.state === 'saved' };
}

function byRepository(slots: CheckedSlot[]): RepositoryCoverage[] {
  const repositories = new Map<string, RepositoryCoverage>();
  for (const { repository, month, cached } of slots) {
    const coverage = repositories.get(repository) ?? { repository, months: [], cached: [] };
    coverage.months.push(month);
    if (cached) coverage.cached.push(month);
    repositories.set(repository, coverage);
  }
  return [...repositories.values()];
}

export async function localCacheCoverageOf(
  localCache: LocalCacheReader,
  history: SelectedHistory,
  range: DateRange,
  now: Date,
): Promise<LocalCacheCoverage> {
  const { ended, inProgress } = monthsOfRange(history.utcDatesOf(range), isoDate(now));
  const slots = localCacheSlotsOf(history.reads, ended);
  const checkedSlots = await mapWithConcurrency(slots, MAX_CONCURRENT_READS, (slot) => checked(localCache, slot));
  return {
    months: ended.map(monthOf),
    inProgress: inProgress ? monthOf(inProgress) : null,
    repositories: byRepository(checkedSlots),
  };
}
