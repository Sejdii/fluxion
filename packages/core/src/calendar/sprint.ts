import { UsageError } from '../errors.js';
import { dayCount, isoDate, utcDay } from './dates.js';
import type { DateRange } from './date-range.js';

export interface Sprint {
  start: string;
  end: string;
}

export interface SprintSetting {
  get(): Promise<Sprint | undefined>;
  set(sprint: Sprint): Promise<void>;
  reset(): Promise<void>;
}

export interface ShownSprint {
  sprint: Sprint;
  current: DateRange;
  days: number;
}

export const SPRINTS_BY_DEFAULT = 12;
export const NO_SPRINT_MESSAGE = 'No sprint is set. Run fluxion sprint set <start> <end> first';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;

export class InMemorySprintSetting implements SprintSetting {
  constructor(private sprint?: Sprint) {}

  get(): Promise<Sprint | undefined> {
    return Promise.resolve(this.sprint);
  }

  set(sprint: Sprint): Promise<void> {
    this.sprint = sprint;
    return Promise.resolve();
  }

  reset(): Promise<void> {
    delete this.sprint;
    return Promise.resolve();
  }
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = utcDay(value);
  return !Number.isNaN(parsed.getTime()) && isoDate(parsed) === value;
}

export function isValidSprint(value: unknown): value is Sprint {
  if (typeof value !== 'object' || value === null) return false;
  const { start, end } = value as Record<string, unknown>;
  return isValidDate(start) && isValidDate(end) && start <= end;
}

export function sprintFrom(start: string, end: string): Sprint {
  for (const date of [start, end]) {
    if (!isValidDate(date)) throw new UsageError(`Invalid date "${date}". Use YYYY-MM-DD`);
  }
  if (end < start) throw new UsageError(`The sprint end ${end} is before its start ${start}`);
  return { start, end };
}

export function sprintLength(sprint: Sprint): number {
  return Math.ceil(dayCount({ since: sprint.start, until: sprint.end }) / DAYS_PER_WEEK) * DAYS_PER_WEEK;
}

export function sprintStartOn(sprint: Sprint, day: Date): Date {
  const length = sprintLength(sprint);
  const elapsed = Math.round((day.getTime() - utcDay(sprint.start).getTime()) / DAY_MS);
  return new Date(utcDay(sprint.start).getTime() + Math.floor(elapsed / length) * length * DAY_MS);
}

export function nextSprintStart(sprint: Sprint, start: Date): Date {
  return new Date(start.getTime() + sprintLength(sprint) * DAY_MS);
}

export function sprintContaining(sprint: Sprint, date: string): DateRange {
  const start = sprintStartOn(sprint, utcDay(date));
  const next = nextSprintStart(sprint, start);
  return { since: isoDate(start), until: isoDate(new Date(next.getTime() - DAY_MS)) };
}

export function defaultSprintStart(sprint: Sprint, end: string): string {
  const last = sprintStartOn(sprint, utcDay(end));
  return isoDate(new Date(last.getTime() - (SPRINTS_BY_DEFAULT - 1) * sprintLength(sprint) * DAY_MS));
}

export function shownSprint(sprint: Sprint, today: string): ShownSprint {
  return { sprint, current: sprintContaining(sprint, today), days: sprintLength(sprint) };
}
