import { mapWithConcurrency } from '#src/domain/concurrency.ts';
import type { LocalCache } from '#src/domain/local-cache/local-cache.ts';
import { localCacheSlotsOf, monthsOfRange, type LocalCacheSlot } from '#src/domain/local-cache/ended-months.ts';
import { type DateRange, isoDate, resolveRange, calendarDateOf, UTC } from '@fluxion/insight';
import { locationName } from '#src/domain/repositories/location.ts';
import { selectedHistoryOf, type HistoryPorts } from '#src/domain/repositories/selected-history.ts';

const MAX_CONCURRENT_MONTHS = 3;
const DEFAULT_PERIOD = 'weekly';

export interface SaveRangePorts extends HistoryPorts {
  localCache: LocalCache;
}

export interface SaveRangeRequest {
  since?: string | undefined;
  until?: string | undefined;
  force?: boolean;
  timeZone?: string | undefined;
}

export type SaveOutcome =
  | { status: 'saved'; repository: string; days: DateRange; pullRequests: number }
  | { status: 'skipped'; repository: string; days: DateRange };

async function saveEntry(
  ports: SaveRangePorts,
  { location, days, former }: LocalCacheSlot,
  force: boolean,
): Promise<SaveOutcome> {
  const repository = locationName(location);
  if (!force && (await ports.localCache.read(location, days)).state === 'saved')
    return { status: 'skipped', repository, days };
  const pullRequests = await ports.pullRequests.mergedPullRequests(location, days);
  await ports.localCache.write(location, days, pullRequests, { former });
  return { status: 'saved', repository, days, pullRequests: pullRequests.length };
}

export async function saveRangeToLocalCache(
  ports: SaveRangePorts,
  request: SaveRangeRequest,
  now: Date,
  onOutcome: (outcome: SaveOutcome) => void = () => undefined,
): Promise<SaveOutcome[]> {
  const timeZone = request.timeZone ?? UTC;
  const range = resolveRange(DEFAULT_PERIOD, request.since, request.until, calendarDateOf(now, timeZone));
  const history = await selectedHistoryOf(ports, timeZone);
  const { ended } = monthsOfRange(history.utcDatesOf(range), isoDate(now));
  return mapWithConcurrency(localCacheSlotsOf(history.reads, ended), MAX_CONCURRENT_MONTHS, async (slot) => {
    const outcome = await saveEntry(ports, slot, request.force ?? false);
    onOutcome(outcome);
    return outcome;
  });
}
