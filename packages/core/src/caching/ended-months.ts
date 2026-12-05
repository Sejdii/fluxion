import type { DateRange } from '../calendar/date-range.js';
import { monthChunks, monthHasEnded } from '../calendar/month-chunks.js';
import { overlapOf } from '../calendar/read-window.js';
import { locationName } from '../repositories/location.js';
import type { LocationRead } from '../repositories/migration.js';
import type { RepositoryRef } from '../source/pull-request-source.js';

const MONTH_LENGTH = 7;

export interface MonthsOfRange {
  ended: DateRange[];
  inProgress: DateRange | null;
}

export interface LocalCacheSlot {
  location: RepositoryRef;
  month: DateRange;
  days: DateRange;
  former: boolean;
}

export function monthOf({ since }: DateRange): string {
  return since.slice(0, MONTH_LENGTH);
}

export function monthsOfRange(utcDates: DateRange, today: string): MonthsOfRange {
  const months = monthChunks(utcDates);
  return {
    ended: months.filter((month) => monthHasEnded(month, today)),
    inProgress: months.find((month) => !monthHasEnded(month, today)) ?? null,
  };
}

function slotKey({ location, days }: LocalCacheSlot): string {
  return `${locationName(location).toLowerCase()}|${days.since}..${days.until}`;
}

export function localCacheSlotsOf(reads: LocationRead[], months: DateRange[]): LocalCacheSlot[] {
  const slots = reads
    .filter((read) => !read.exported)
    .flatMap(({ location, window, former }) =>
      months.flatMap((month) => {
        const days = overlapOf(month, window);
        return days ? [{ location, month, days, former }] : [];
      }),
    );
  return [...new Map(slots.map((slot) => [slotKey(slot), slot])).values()];
}
