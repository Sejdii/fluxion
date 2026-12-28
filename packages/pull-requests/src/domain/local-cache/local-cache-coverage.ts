import type { Panel, PeriodRequest, PublicHolidays, WorkSchedule } from '@fluxion/insight';
import { mapWithConcurrency } from '#src/domain/concurrency.ts';
import {
  localCacheSlotsOf,
  monthOf,
  monthsOfRange,
  type LocalCacheSlot,
} from '#src/domain/local-cache/ended-months.ts';
import type { LocalCacheReader } from '#src/domain/local-cache/local-cache.ts';
import { type DateRange, isoDate, resolvePeriods, workingCalendarOf } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import {
  selectedHistoryOf,
  type HistoryPorts,
  type SelectedHistory,
} from '#src/domain/repositories/selected-history.ts';

export interface RepositoryCoverage {
  repository: string;
  months: string[];
  cached: string[];
}

export interface LocalCacheCoverage {
  months: string[];
  inProgress?: string;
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
    ...(inProgress ? { inProgress: monthOf(inProgress) } : {}),
    repositories: byRepository(checkedSlots),
  };
}

export async function queryLocalCacheCoverage(
  ports: HistoryPorts & { localCache: LocalCacheReader; publicHolidays: PublicHolidays },
  request: Omit<PeriodRequest, 'calendar'> & { workSchedule?: WorkSchedule | undefined },
  now: Date,
): Promise<LocalCacheCoverage> {
  const calendar = workingCalendarOf(request.workSchedule, ports.publicHolidays);
  const { range, timeZone } = resolvePeriods({ ...request, calendar }, now, true);
  return localCacheCoverageOf(ports.localCache, await selectedHistoryOf(ports, timeZone), range, now);
}
