import type { DateRange, InstantRange } from '#src/domain/calendar/date-range.ts';
import { dayAfter, isoDate, utcDay } from '#src/domain/calendar/dates.ts';

const MS_PER_SECOND = 1000;
const SEARCH_SECONDS = 2 * 24 * 60 * 60;

export const UTC = 'UTC';

export function calendarZoneOf(schedule: { timeZone: string } | undefined): string {
  return schedule?.timeZone ?? UTC;
}

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known) return known;
  const created = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  formatters.set(timeZone, created);
  return created;
}

type LocalField = 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second';

function localFieldsAt(instant: number, timeZone: string): Record<LocalField, number> {
  const parts = formatterOf(timeZone).formatToParts(new Date(instant));
  return Object.fromEntries(parts.map((part) => [part.type, Number(part.value)])) as Record<LocalField, number>;
}

export function datePartsAt(instant: number, timeZone: string): DateParts {
  const { year, month, day } = localFieldsAt(instant, timeZone);
  return { year, month, day };
}

export function isoDateOf({ year, month, day }: DateParts): string {
  return isoDate(new Date(Date.UTC(year, month - 1, day)));
}

export function datePartsOf(date: string): DateParts {
  const day = utcDay(date);
  return { year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate() };
}

export interface ClockReading {
  date: DateParts;
  minuteOfDay: number;
}

export const MINUTES_PER_HOUR = 60;

export function clockAt(instant: number, timeZone: string): ClockReading {
  const { year, month, day, hour, minute } = localFieldsAt(instant, timeZone);
  return { date: { year, month, day }, minuteOfDay: hour * MINUTES_PER_HOUR + minute };
}

function offsetAt(instant: number, timeZone: string): number {
  const { year, month, day, hour, minute, second } = localFieldsAt(instant, timeZone);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return wallClockAsUtc - Math.floor(instant / MS_PER_SECOND) * MS_PER_SECOND;
}

function transitionBetween(earlier: number, later: number, timeZone: string): number {
  const offsetAfter = offsetAt(later, timeZone);
  let [before, after] = [earlier, later];
  while (after - before > MS_PER_SECOND) {
    const middle = Math.floor((before + after) / 2);
    if (offsetAt(middle, timeZone) === offsetAfter) after = middle;
    else before = middle;
  }
  return after;
}

function computeInstantOf(date: DateParts, minutes: number, timeZone: string): number {
  const wallClockAsUtc = Date.UTC(date.year, date.month - 1, date.day, 0, minutes);
  const firstOffset = offsetAt(wallClockAsUtc, timeZone);
  const guess = wallClockAsUtc - firstOffset;
  const secondOffset = offsetAt(guess, timeZone);
  if (secondOffset === firstOffset) return guess;
  return transitionBetween(
    Math.min(guess, wallClockAsUtc - secondOffset),
    Math.max(guess, wallClockAsUtc - secondOffset),
    timeZone,
  );
}

const instants = new Map<string, number>();

export function instantOf(date: DateParts, minutes: number, timeZone: string): number {
  const key = `${timeZone}|${date.year}-${date.month}-${date.day}|${minutes}`;
  const known = instants.get(key);
  if (known !== undefined) return known;
  const computed = computeInstantOf(date, minutes, timeZone);
  instants.set(key, computed);
  return computed;
}

export function calendarDateOf(instant: string | Date, timeZone: string): string {
  return isoDateOf(datePartsAt(new Date(instant).getTime(), timeZone));
}

const dateStarts = new Map<string, number>();

function firstSecondOfDate(date: string, timeZone: string): number {
  let before = utcDay(date).getTime() / MS_PER_SECOND - SEARCH_SECONDS;
  let after = before + 2 * SEARCH_SECONDS;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (calendarDateOf(new Date(middle * MS_PER_SECOND), timeZone) < date) before = middle;
    else after = middle;
  }
  return after * MS_PER_SECOND;
}

function startOfDate(date: string, timeZone: string): number {
  const key = `${timeZone}|${date}`;
  const known = dateStarts.get(key);
  if (known !== undefined) return known;
  const computed = firstSecondOfDate(date, timeZone);
  dateStarts.set(key, computed);
  return computed;
}

function secondsIso(instant: number): string {
  return new Date(instant).toISOString().replace('.000Z', 'Z');
}

export function instantsCovering({ since, until }: DateRange, timeZone: string): InstantRange {
  return {
    first: secondsIso(startOfDate(since, timeZone)),
    last: secondsIso(startOfDate(dayAfter(until), timeZone) - MS_PER_SECOND),
  };
}

export function utcDatesCovering(range: DateRange, timeZone: string): DateRange {
  const { first, last } = instantsCovering(range, timeZone);
  return { since: calendarDateOf(first, UTC), until: calendarDateOf(last, UTC) };
}
