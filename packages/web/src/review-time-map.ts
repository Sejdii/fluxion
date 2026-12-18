import type { ReviewTimeMap, ReviewTimeMapPoint, ReviewTimeMedians } from '@fluxion/core';
import { formatValue } from './format.js';
import type { WorkingDay } from './working-day.js';

export const FRAME = { width: 760, left: 64, right: 24, top: 28, plotBottom: 316, laneTop: 336, laneBottom: 384 };
export const FRAME_HEIGHT = 440;
const MINUTE = 1 / 60;
const QUARTER_HOUR = 0.25;
const SHORT_TICKS = [MINUTE, QUARTER_HOUR, 1, 4];
const DAY_TICKS = [1, 3, 10, 30, 100, 300];
const MIN_RADIUS = 4;
const RADIUS_PER_ROOT_COMMENT = 2;
const MAX_RADIUS = 16;
const PERCENT = 100;

export interface LogAxis {
  low: number;
  high: number;
  ticks: number[];
}

export interface MapDot {
  point: ReviewTimeMapPoint;
  key: string;
  x: number;
  y: number;
  radius: number;
  label: string;
}

export interface MapLines {
  waitingX: number | null;
  completionY: number | null;
}

export interface MapView {
  shown: ReviewTimeMapPoint[];
  dots: MapDot[];
  lines: MapLines;
  medians: ReviewTimeMedians;
  scope: string;
}

export function dotKeyOf(point: ReviewTimeMapPoint): string {
  return point.url;
}

function candidateTicks(day: WorkingDay): number[] {
  return [...SHORT_TICKS.filter((tick) => tick < day.hours), ...DAY_TICKS.map((days) => days * day.hours)];
}

export function axisOf(values: number[], day: WorkingDay): LogAxis {
  const candidates = candidateTicks(day);
  const positive = values.filter((value) => value > 0);
  const lowest = positive.length > 0 ? Math.min(...positive) : 0;
  const highest = Math.max(0, ...values);
  const lowIndex = Math.max(
    0,
    candidates.findLastIndex((tick) => tick <= lowest),
  );
  const reaching = candidates.findIndex((tick) => tick >= highest);
  const highIndex = Math.min(candidates.length - 1, Math.max(lowIndex + 1, reaching === -1 ? Infinity : reaching));
  const ticks = candidates.slice(lowIndex, highIndex + 1);
  return { low: ticks[0] ?? MINUTE, high: ticks[ticks.length - 1] ?? 1, ticks };
}

export function shareOnAxis(axis: LogAxis, value: number): number {
  const clamped = Math.min(axis.high, Math.max(axis.low, value));
  return (Math.log(clamped) - Math.log(axis.low)) / (Math.log(axis.high) - Math.log(axis.low));
}

export function tickLabelOf(tick: number, day: WorkingDay): string {
  if (tick < day.hours) return formatValue('hours', tick, day);
  return `${Number((tick / day.hours).toFixed(1))}d`;
}

export function durationOf(value: number | null, day: WorkingDay): string {
  return formatValue('hours', value, day);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function dotLabelOf(point: ReviewTimeMapPoint, day: WorkingDay): string {
  const completion = point.completionHours === null ? 'no response' : durationOf(point.completionHours, day);
  return [
    `${point.repository} #${point.number}`,
    `waiting ${durationOf(point.waitingHours, day)}`,
    `completion ${completion}`,
    `total ${durationOf(point.totalHours, day)}`,
    plural(point.comments, 'comment'),
  ].join(' · ');
}

function radiusOf(comments: number): number {
  return Math.min(MAX_RADIUS, MIN_RADIUS + RADIUS_PER_ROOT_COMMENT * Math.sqrt(comments));
}

export function xOfShare(share: number): number {
  return FRAME.left + share * (FRAME.width - FRAME.left - FRAME.right);
}

export function yOfShare(share: number): number {
  return FRAME.plotBottom - share * (FRAME.plotBottom - FRAME.top);
}

export function laneY(): number {
  return (FRAME.laneTop + FRAME.laneBottom) / 2;
}

export interface MapAxes {
  waiting: LogAxis;
  completion: LogAxis;
}

export function axesOf(map: ReviewTimeMap, day: WorkingDay): MapAxes {
  return {
    waiting: axisOf(
      map.points.map((point) => point.waitingHours),
      day,
    ),
    completion: axisOf(
      map.points.flatMap((point) => (point.completionHours === null ? [] : [point.completionHours])),
      day,
    ),
  };
}

function dotOf(point: ReviewTimeMapPoint, axes: MapAxes, day: WorkingDay): MapDot {
  const y = point.completionHours === null ? laneY() : yOfShare(shareOnAxis(axes.completion, point.completionHours));
  return {
    point,
    key: dotKeyOf(point),
    x: xOfShare(shareOnAxis(axes.waiting, point.waitingHours)),
    y,
    radius: radiusOf(point.comments),
    label: dotLabelOf(point, day),
  };
}

export function mapViewOf(map: ReviewTimeMap, period: string | null, day: WorkingDay): MapView {
  const axes = axesOf(map, day);
  const shown = period === null ? map.points : map.points.filter((point) => point.period === period);
  const medians = period === null ? map.median : (map.periodMedians[period] ?? { waiting: null, completion: null });
  return {
    shown,
    dots: shown.map((point) => dotOf(point, axes, day)),
    lines: {
      waitingX: medians.waiting === null ? null : xOfShare(shareOnAxis(axes.waiting, medians.waiting)),
      completionY: medians.completion === null ? null : yOfShare(shareOnAxis(axes.completion, medians.completion)),
    },
    medians,
    scope: period === null ? 'the whole range' : period,
  };
}

export function shareOfTotal(part: number, total: number): number {
  return total > 0 ? (part / total) * PERCENT : 0;
}

export function periodsOf(map: ReviewTimeMap): string[] {
  return [...new Set(map.points.map((point) => point.period))];
}

export const CORNERS = {
  topLeft: 'Quick pickup, slow finish',
  topRight: 'Slow pickup, slow finish',
  bottomLeft: 'Quick pickup, quick finish',
  bottomRight: 'Slow pickup, quick finish',
};
