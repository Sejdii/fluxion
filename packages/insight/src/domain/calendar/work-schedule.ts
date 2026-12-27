import { instantOf, datePartsAt, type DateParts } from '#src/domain/calendar/time-zone.ts';
import { UsageError } from '#src/domain/errors.ts';

const MS_PER_HOUR = 60 * 60 * 1000;
const HOURS_PER_CLOCK_DAY = 24;
const MS_PER_DAY = HOURS_PER_CLOCK_DAY * MS_PER_HOUR;
const MINUTES_PER_HOUR = 60;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
type Weekday = (typeof WEEKDAYS)[number];
export const MONDAY_FIRST: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEK_LENGTH = WEEKDAYS.length;
const DEFAULT_DAYS = 'mon-fri';
const DEFAULT_HOURS = '09:00-17:00';
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type { Weekday };

export interface WorkSchedule {
  days: Weekday[];
  start: string;
  end: string;
  timeZone: string;
}

export interface WorkScheduleInput {
  days?: string | undefined;
  hours?: string | undefined;
  timeZone?: string | undefined;
}

function weekdayIndex(text: string): number {
  const index = WEEKDAYS.indexOf(text.trim().toLowerCase() as Weekday);
  if (index === -1) throw new UsageError(`Unknown weekday "${text}". Use ${MONDAY_FIRST.join(', ')}`);
  return index;
}

function daysOfItem(item: string): number[] {
  const bounds = item.split('-').map(weekdayIndex);
  if (bounds.length > 2)
    throw new UsageError(`Invalid work days "${item}". Use a range like mon-fri or a list like mon,wed,fri`);
  const [from, to = from] = bounds as [number, number?];
  const length = ((to - from + WEEK_LENGTH) % WEEK_LENGTH) + 1;
  return Array.from({ length }, (_, offset) => (from + offset) % WEEK_LENGTH);
}

function parseDays(text: string): Weekday[] {
  if (text.trim() === '') throw new UsageError('Work days must not be empty');
  const indexes = new Set(text.split(',').flatMap(daysOfItem));
  return MONDAY_FIRST.filter((day) => indexes.has(WEEKDAYS.indexOf(day)));
}

function minutesOf(time: string): number {
  const match = TIME_PATTERN.exec(time.trim());
  if (!match) throw new UsageError(`Invalid time "${time}". Use HH:MM`);
  const [hours, minutes] = match.slice(1).map(Number) as [number, number];
  return hours * MINUTES_PER_HOUR + minutes;
}

function parseHours(text: string): { start: string; end: string } {
  const bounds = text.split('-').map((part) => part.trim());
  if (bounds.length !== 2) throw new UsageError(`Invalid work hours "${text}". Use HH:MM-HH:MM`);
  const [start, end] = bounds as [string, string];
  if (minutesOf(start) >= minutesOf(end)) throw new UsageError(`Work hours "${text}" must start before they end`);
  return { start, end };
}

function machineTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function checkedTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new UsageError(`Unknown time zone "${timeZone}". Use an IANA name such as Europe/Warsaw`);
  }
  return timeZone;
}

export function parseWorkSchedule(input: WorkScheduleInput): WorkSchedule {
  return {
    days: parseDays(input.days ?? DEFAULT_DAYS),
    ...parseHours(input.hours ?? DEFAULT_HOURS),
    timeZone: checkedTimeZone(input.timeZone ?? machineTimeZone()),
  };
}

export function workingMinutesOf(schedule: WorkSchedule): { opens: number; closes: number } {
  return { opens: minutesOf(schedule.start), closes: minutesOf(schedule.end) };
}

export function workingDayHours(schedule?: WorkSchedule): number {
  if (!schedule) return HOURS_PER_CLOCK_DAY;
  return (minutesOf(schedule.end) - minutesOf(schedule.start)) / MINUTES_PER_HOUR;
}

function utcWeekdayOf(day: Date): Weekday {
  return WEEKDAYS[day.getUTCDay()] as Weekday;
}

export function weekdayOf(date: DateParts): Weekday {
  return utcWeekdayOf(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

export function isWorkingWeekday(schedule: WorkSchedule, day: Date): boolean {
  return schedule.days.includes(utcWeekdayOf(day));
}

function nextDate(date: DateParts): DateParts {
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day) + MS_PER_DAY);
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
}

function sameDate(a: DateParts, b: DateParts): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function workingHoursBetween(schedule: WorkSchedule, start: string, end: string): number {
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (to <= from) return 0;
  const { opens, closes } = workingMinutesOf(schedule);
  const lastDate = datePartsAt(to, schedule.timeZone);
  let total = 0;
  for (let date = datePartsAt(from, schedule.timeZone); ; date = nextDate(date)) {
    if (schedule.days.includes(weekdayOf(date))) {
      const overlapStart = Math.max(from, instantOf(date, opens, schedule.timeZone));
      const overlapEnd = Math.min(to, instantOf(date, closes, schedule.timeZone));
      total += Math.max(0, overlapEnd - overlapStart);
    }
    if (sameDate(date, lastDate)) return total / MS_PER_HOUR;
  }
}
