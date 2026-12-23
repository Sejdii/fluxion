import type { WorkingDay } from './working-day.js';

const MINUTES_PER_HOUR = 60;
const DURATIONS_IN_DAYS_FROM = 2;
const ONE_DECIMAL = 10;
const TWO_DECIMALS = 100;
export const NO_VALUE = '—';
export const PARTIAL_LABEL = 'partial (migration)';
export const PARTIAL_PERIOD_LABEL = 'partial period';

export const LINE_AND_RATE_UNITS = ['lines', 'lines/day', 'commits/day'];
const GIT_UNITS = [...LINE_AND_RATE_UNITS, 'commits'];

export function isGitUnit(unit: string | undefined): boolean {
  return unit !== undefined && GIT_UNITS.includes(unit);
}

export function isDailyRateUnit(unit: string | undefined): boolean {
  return unit?.endsWith('/day') === true;
}

export function partialLabelOf(unit: string | undefined): string {
  return isGitUnit(unit) ? PARTIAL_PERIOD_LABEL : PARTIAL_LABEL;
}

function hours(value: number, day: WorkingDay): string {
  if (value < 1) return `${Math.round(value * MINUTES_PER_HOUR)}m`;
  if (value >= DURATIONS_IN_DAYS_FROM * day.hours) return `${(value / day.hours).toFixed(1)}d`;
  return `${value < ONE_DECIMAL ? value.toFixed(1) : Math.round(value)}h`;
}

export function formatValue(unit: string | undefined, value: number | null | undefined, day: WorkingDay): string {
  if (value === null || value === undefined) return NO_VALUE;
  if (unit === 'hours') return hours(value, day);
  if (unit === 'share') return `${value}%`;
  const scale = unit === 'commits/day' ? TWO_DECIMALS : ONE_DECIMAL;
  return Number.isInteger(value) ? value.toLocaleString('en-US') : String(Math.round(value * scale) / scale);
}

const KB = 1024;
const MB = KB * KB;
const GB = KB * MB;

export function formatBytes(bytes: number): string {
  if (bytes < MB) return `${Math.max(bytes === 0 ? 0 : 1, Math.round(bytes / KB))} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${(bytes / GB).toFixed(2)} GB`;
}
