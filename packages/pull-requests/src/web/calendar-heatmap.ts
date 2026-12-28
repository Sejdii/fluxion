import type { CalendarHeatmap } from '#src/domain/index.ts';
import type { Weekday } from '@fluxion/insight';

const DAY_MS = 24 * 60 * 60 * 1000;
const PERCENT = 100;
const LIGHTEST_SHARE = 0.25;
const MONTH_LENGTH = 3;

const WEEKDAY_ORDER: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SHORT_NAMES: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export interface CalendarCell {
  date: string;
  row: number;
  count: number | null;
  holiday: boolean;
  level: number;
  label: string;
  fill: string | null;
}

export interface CalendarWeek {
  month: string | null;
  monthKey: string | null;
  cells: CalendarCell[];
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

function labelOf(date: string, count: number | null, holiday: boolean): string {
  if (holiday) return `${longDate(date)} · Holiday`;
  return count === null ? '' : `${longDate(date)} · ${prs(count)}`;
}

function weekOf(
  monday: string,
  heatmap: CalendarHeatmap,
  counts: Map<string, number>,
  holidays: Set<string>,
): CalendarWeek {
  const cells = heatmap.weekdays.map((weekday) => {
    const row = heatmap.weekdays.indexOf(weekday);
    const date = new Date(dateOf(monday).getTime() + WEEKDAY_ORDER.indexOf(weekday) * DAY_MS)
      .toISOString()
      .slice(0, 10);
    const count = counts.get(date) ?? null;
    const holiday = holidays.has(date);
    const level = count === null ? 0 : levelOf(count, heatmap.thresholds);
    return {
      date,
      row,
      count,
      holiday,
      level,
      label: labelOf(date, count, holiday),
      fill: fillOf(level, heatmap.thresholds.length),
    };
  });
  const first = cells.find((cell) => cell.count !== null || cell.holiday);
  return { month: first ? monthName(first.date) : null, monthKey: first ? first.date.slice(0, 7) : null, cells };
}

export function calendarModelOf(heatmap: CalendarHeatmap): CalendarModel {
  const counts = new Map(heatmap.cells.map((cell) => [cell.date, cell.count]));
  const holidays = new Set(heatmap.holidays);
  const weeks: CalendarWeek[] = [];
  for (
    let monday = mondayOf(heatmap.first);
    monday <= heatmap.last;
    monday = new Date(dateOf(monday).getTime() + WEEKDAY_ORDER.length * DAY_MS).toISOString().slice(0, 10)
  ) {
    weeks.push(weekOf(monday, heatmap, counts, holidays));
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
    hasHolidays: labelled.some((week) => week.cells.some((cell) => cell.holiday)),
    outsideLine: outsideLineOf(heatmap),
    timeZone: heatmap.timeZone,
  };
}
