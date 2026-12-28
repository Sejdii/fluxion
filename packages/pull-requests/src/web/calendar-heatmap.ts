import type { CalendarHeatmap } from '#src/domain/index.ts';
import type { Weekday } from '@fluxion/insight';

const DAY_MS = 24 * 60 * 60 * 1000;
const PERCENT = 100;
const LIGHTEST_SHARE = 0.25;
const MONTH_LENGTH = 3;

const WEEKDAY_ORDER: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const SHORT_NAMES: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

interface Placed {
  date: string;
  row: number;
}

export type CalendarCell = Placed &
  (
    | { kind: 'outside' }
    | { kind: 'holiday'; label: string }
    | { kind: 'day'; label: string; level: number; fill: string | null }
  );

export function isDrawn(cell: CalendarCell): cell is Exclude<CalendarCell, { kind: 'outside' }> {
  return cell.kind !== 'outside';
}

export interface CalendarWeek {
  month: string | null;
  monthKey: string | null;
  cells: CalendarCell[];
}

interface CalendarDays {
  counts: Map<string, number>;
  holidays: Set<string>;
}

export interface CalendarShade {
  level: number;
  label: string;
  fill: string | null;
}

export interface CalendarModel {
  days: string[];
  weeks: CalendarWeek[];
  shades: CalendarShade[];
  hasHolidays: boolean;
  outsideLine: string;
  timeZone: string;
}

function number(count: number): string {
  return count.toLocaleString('en-US');
}

function prs(count: number): string {
  return `${number(count)} ${count === 1 ? 'PR' : 'PRs'}`;
}

function dateOf(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function weekdayIndexOf(date: string): number {
  return (dateOf(date).getUTCDay() + 6) % WEEKDAY_ORDER.length;
}

function mondayOf(date: string): string {
  return new Date(dateOf(date).getTime() - weekdayIndexOf(date) * DAY_MS).toISOString().slice(0, 10);
}

function longDate(date: string): string {
  return dateOf(date).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function monthName(date: string): string {
  return dateOf(date).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }).slice(0, MONTH_LENGTH);
}

function levelOf(count: number, thresholds: number[]): number {
  if (count === 0) return 0;
  const index = thresholds.findIndex((threshold) => count <= threshold);
  return (index === -1 ? thresholds.length - 1 : index) + 1;
}

function fillOf(level: number, steps: number): string | null {
  if (level === 0) return null;
  const share = steps <= 1 ? 1 : LIGHTEST_SHARE + (1 - LIGHTEST_SHARE) * ((level - 1) / (steps - 1));
  return `color-mix(in oklab, var(--accent) ${Math.round(share * PERCENT)}%, var(--panel))`;
}

function shadesOf(thresholds: number[]): CalendarShade[] {
  const steps = thresholds.map((threshold, index) => {
    const from = (thresholds[index - 1] ?? 0) + 1;
    return {
      level: index + 1,
      label: from === threshold ? String(threshold) : `${from}–${threshold}`,
      fill: fillOf(index + 1, thresholds.length),
    };
  });
  return [{ level: 0, label: '0', fill: null }, ...steps];
}

function outsideLineOf({ outside, total }: CalendarHeatmap): string {
  if (outside === 0) return `All ${number(total)} merged ${total === 1 ? 'PR is' : 'PRs are'} shown.`;
  return `${number(outside)} of ${number(total)} merged PRs were merged outside working days and are not shown.`;
}

function cellOf(placed: Placed, heatmap: CalendarHeatmap, days: CalendarDays): CalendarCell {
  const { date } = placed;
  if (days.holidays.has(date)) return { ...placed, kind: 'holiday', label: `${longDate(date)} · Holiday` };
  const count = days.counts.get(date);
  if (count === undefined) return { ...placed, kind: 'outside' };
  const level = levelOf(count, heatmap.thresholds);
  return {
    ...placed,
    kind: 'day',
    label: `${longDate(date)} · ${prs(count)}`,
    level,
    fill: fillOf(level, heatmap.thresholds.length),
  };
}

function weekOf(monday: string, heatmap: CalendarHeatmap, days: CalendarDays): CalendarWeek {
  const cells = heatmap.weekdays.map((weekday, row) => {
    const date = new Date(dateOf(monday).getTime() + WEEKDAY_ORDER.indexOf(weekday) * DAY_MS)
      .toISOString()
      .slice(0, 10);
    return cellOf({ date, row }, heatmap, days);
  });
  const first = cells.find(isDrawn);
  return { month: first ? monthName(first.date) : null, monthKey: first ? first.date.slice(0, 7) : null, cells };
}

export function calendarModelOf(heatmap: CalendarHeatmap): CalendarModel {
  const days = {
    counts: new Map(heatmap.cells.map((cell) => [cell.date, cell.count])),
    holidays: new Set(heatmap.holidays),
  };
  const weeks: CalendarWeek[] = [];
  for (
    let monday = mondayOf(heatmap.first);
    monday <= heatmap.last;
    monday = new Date(dateOf(monday).getTime() + WEEKDAY_ORDER.length * DAY_MS).toISOString().slice(0, 10)
  ) {
    weeks.push(weekOf(monday, heatmap, days));
  }
  let previous: string | null = null;
  const labelled = weeks.map((week) => {
    const month = week.monthKey !== previous ? week.month : null;
    previous = week.monthKey ?? previous;
    return { ...week, month };
  });
  return {
    days: heatmap.weekdays.map((weekday) => SHORT_NAMES[weekday]),
    weeks: labelled,
    shades: shadesOf(heatmap.thresholds),
    hasHolidays: labelled.some((week) => week.cells.some((cell) => cell.kind === 'holiday')),
    outsideLine: outsideLineOf(heatmap),
    timeZone: heatmap.timeZone,
  };
}
