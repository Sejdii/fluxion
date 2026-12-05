import { mapWithConcurrency } from '../../caching/concurrency.js';
import type { LocalCache } from '../../caching/local-cache.js';
import { localCacheSlotsOf, monthsOfRange, type LocalCacheSlot } from '../../caching/ended-months.js';
import type { DateRange } from '../../calendar/date-range.js';
import { isoDate } from '../../calendar/dates.js';
import { resolveRange } from '../../calendar/range.js';
import { calendarDateOf, UTC } from '../../calendar/time-zone.js';
import type { MetricPorts } from '../../metric-ports.js';
import { locationName } from '../../repositories/location.js';
import { selectedHistoryOf } from '../../repositories/selected-history.js';

const MAX_CONCURRENT_MONTHS = 3;
const DEFAULT_PERIOD = 'weekly';

export interface SaveRangePorts extends MetricPorts {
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
