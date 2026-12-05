import { mapWithConcurrency } from '../../caching/concurrency.js';
import type { LocalCache } from '../../caching/local-cache.js';
import type { DateRange } from '../../calendar/date-range.js';
import { isoDate } from '../../calendar/dates.js';
import { monthChunks, monthHasEnded } from '../../calendar/month-chunks.js';
import { resolveRange } from '../../calendar/range.js';
import { overlapOf } from '../../calendar/read-window.js';
import { UTC } from '../../calendar/time-zone.js';
import type { MetricPorts } from '../../metric-ports.js';
import { locationName } from '../../repositories/location.js';
import type { LocationRead } from '../../repositories/migration.js';
import { selectedHistoryOf } from '../../repositories/selected-history.js';
import type { RepositoryRef } from '../../source/pull-request-source.js';

const MAX_CONCURRENT_MONTHS = 3;
const DEFAULT_PERIOD = 'weekly';

export interface SaveRangePorts extends MetricPorts {
  localCache: LocalCache;
}

export interface SaveRangeRequest {
  since?: string | undefined;
  until?: string | undefined;
  force?: boolean;
}

export type SaveOutcome =
  | { status: 'saved'; repository: string; days: DateRange; pullRequests: number }
  | { status: 'skipped'; repository: string; days: DateRange };

interface Entry {
  location: RepositoryRef;
  days: DateRange;
  former: boolean;
}

function entriesOf(reads: LocationRead[], months: DateRange[]): Entry[] {
  const entries = reads
    .filter((read) => !read.exported)
    .flatMap(({ location, window, former }) =>
      months.flatMap((month) => {
        const days = overlapOf(month, window);
        return days ? [{ location, days, former }] : [];
      }),
    );
  const keyOf = ({ location, days }: Entry) => `${locationName(location).toLowerCase()}|${days.since}..${days.until}`;
  return [...new Map(entries.map((entry) => [keyOf(entry), entry])).values()];
}

async function saveEntry(
  ports: SaveRangePorts,
  { location, days, former }: Entry,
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
  const today = isoDate(now);
  const range = resolveRange(DEFAULT_PERIOD, request.since, request.until, today);
  const months = monthChunks(range).filter((month) => monthHasEnded(month, today));
  const history = await selectedHistoryOf(ports, UTC);
  return mapWithConcurrency(entriesOf(history.reads, months), MAX_CONCURRENT_MONTHS, async (entry) => {
    const outcome = await saveEntry(ports, entry, request.force ?? false);
    onOutcome(outcome);
    return outcome;
  });
}
