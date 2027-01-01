import type { Weekday } from '@fluxion/insight';
import type { WeeklyHeatmap, WeeklyHeatmapView } from '#src/domain/index.ts';

export type Moment = keyof WeeklyHeatmap;

export const MOMENTS: readonly { moment: Moment; label: string; subtitle: string }[] = [
  { moment: 'merged', label: 'Merged', subtitle: 'by when they were merged' },
  { moment: 'readyForReview', label: 'Ready for review', subtitle: 'by when they became ready for review' },
];

const DAY_NAMES: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

const SHORT_DAY_LENGTH = 3;
const PERCENT = 100;
const LIGHTEST_SHARE = 0.25;

export interface HeatmapCell {
  hour: number;
  count: number;
  label: string;
  fill: string | null;
}

export interface HeatmapRow {
  weekday: Weekday;
  name: string;
  short: string;
  cells: HeatmapCell[];
  total: number;
}

export interface HeatmapColumn {
  hour: number;
  label: string;
  partial: boolean;
  total: number;
}

export interface HeatmapPeak {
  title: string;
  caption: string;
}

export interface HeatmapModel {
  rows: HeatmapRow[];
  columns: HeatmapColumn[];
  highestCell: number;
  highestRow: number;
  highestColumn: number;
  peaks: HeatmapPeak[];
  outsideLine: string;
  partialNote: string | null;
  emptyNote: string;
  timeZone: string;
}

function twoDigitHour(hour: number): string {
  return String(hour).padStart(2, '0');
}

function prs(count: number): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'PR' : 'PRs'}`;
}

function shareOf(count: number, shown: number): string {
  return `${shown === 0 ? 0 : Math.round((count / shown) * PERCENT)}%`;
}

function fillOf(count: number, highest: number): string | null {
  if (count === 0) return null;
  const share = highest <= 1 ? 1 : LIGHTEST_SHARE + (1 - LIGHTEST_SHARE) * ((count - 1) / (highest - 1));
  return `color-mix(in oklab, var(--accent) ${Math.round(share * PERCENT)}%, var(--panel))`;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function firstHighest<T>(items: T[], count: (item: T) => number): T | undefined {
  return items.reduce<T | undefined>(
    (best, item) => (best === undefined || count(item) > count(best) ? item : best),
    undefined,
  );
}

function peaksOf(rows: HeatmapRow[], columns: HeatmapColumn[], shown: number): HeatmapPeak[] {
  if (shown === 0) return [];
  const caption = (what: string, count: number) => `${what} · ${prs(count)} · ${shareOf(count, shown)}`;
  const busiestCell = firstHighest(
    rows.flatMap((row) => row.cells.map((cell) => ({ row, cell }))),
    ({ cell }) => cell.count,
  );
  const busiestDay = firstHighest(rows, (row) => row.total);
  const busiestHour = firstHighest(columns, (column) => column.total);
  if (!busiestCell || !busiestDay || !busiestHour) return [];
  return [
    {
      title: `${busiestCell.row.short} ${twoDigitHour(busiestCell.cell.hour)}:00`,
      caption: caption('busiest hour of the week', busiestCell.cell.count),
    },
    { title: busiestDay.name, caption: caption('busiest day', busiestDay.total) },
    { title: `${busiestHour.label}:00`, caption: caption('busiest hour of the day', busiestHour.total) },
  ];
}

interface HeatmapWording {
  leftOut: string;
  partialNote: string;
  emptyNote: string;
}

const DURING_WORK_HOURS: HeatmapWording = {
  leftOut: 'outside working hours',
  partialNote: 'Dotted hours are only partly working time.',
  emptyNote: 'No merged PRs in working hours.',
};

const OUTSIDE_WORK_HOURS: HeatmapWording = {
  leftOut: 'inside job hours',
  partialNote: 'Dotted hours are partly job hours on work days.',
  emptyNote: 'No merged PRs outside job hours.',
};

function outsideLineOf({ outside, total }: WeeklyHeatmapView, { leftOut }: HeatmapWording): string {
  if (outside === 0) return `All ${total.toLocaleString('en-US')} merged ${total === 1 ? 'PR is' : 'PRs are'} shown.`;
  return `${outside.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} merged PRs were ${leftOut} and are not shown.`;
}

function rowsOf(view: WeeklyHeatmapView, shown: number, highestCell: number): HeatmapRow[] {
  return view.weekdays.map((weekday, index) => {
    const counts = view.counts[index] ?? [];
    const name = DAY_NAMES[weekday];
    const cells = view.hours.map((hour, column) => {
      const count = counts[column] ?? 0;
      const span = `${twoDigitHour(hour)}:00–${twoDigitHour(hour)}:59`;
      return {
        hour,
        count,
        label: `${name} ${span} · ${prs(count)} · ${shareOf(count, shown)} of shown`,
        fill: fillOf(count, highestCell),
      };
    });
    return { weekday, name, short: name.slice(0, SHORT_DAY_LENGTH), cells, total: sum(counts) };
  });
}

function columnsOf(view: WeeklyHeatmapView): HeatmapColumn[] {
  return view.hours.map((hour, column) => ({
    hour,
    label: twoDigitHour(hour),
    partial: view.partialHours.includes(hour),
    total: sum(view.counts.map((counts) => counts[column] ?? 0)),
  }));
}

export function heatmapModelOf(view: WeeklyHeatmapView): HeatmapModel {
  const shown = view.total - view.outside;
  const highestCell = Math.max(0, ...view.counts.flat());
  const rows = rowsOf(view, shown, highestCell);
  const columns = columnsOf(view);
  const wording = view.outsideHours ? OUTSIDE_WORK_HOURS : DURING_WORK_HOURS;
  return {
    rows,
    columns,
    highestCell,
    highestRow: Math.max(0, ...rows.map((row) => row.total)),
    highestColumn: Math.max(0, ...columns.map((column) => column.total)),
    peaks: peaksOf(rows, columns, shown),
    outsideLine: outsideLineOf(view, wording),
    partialNote: view.partialHours.length > 0 ? wording.partialNote : null,
    emptyNote: wording.emptyNote,
    timeZone: view.timeZone,
  };
}
