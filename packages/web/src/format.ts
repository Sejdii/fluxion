const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const HOURS_SHOWN_AS_DAYS = 48;
const ONE_DECIMAL = 10;
export const NO_VALUE = '—';
export const PARTIAL_LABEL = 'partial (migration)';
export const PARTIAL_PERIOD_LABEL = 'partial period';

export function isLinesUnit(unit: string | undefined): boolean {
  return unit === 'lines' || unit === 'lines/day';
}

export function partialLabelOf(unit: string | undefined): string {
  return isLinesUnit(unit) ? PARTIAL_PERIOD_LABEL : PARTIAL_LABEL;
}

function hours(value: number): string {
  if (value < 1) return `${Math.round(value * MINUTES_PER_HOUR)}m`;
  if (value >= HOURS_SHOWN_AS_DAYS) return `${(value / HOURS_PER_DAY).toFixed(1)}d`;
  return `${value < ONE_DECIMAL ? value.toFixed(1) : Math.round(value)}h`;
}

export function formatValue(unit: string | undefined, value: number | null | undefined): string {
  if (value === null || value === undefined) return NO_VALUE;
  if (unit === 'hours') return hours(value);
  return Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : String(Math.round(value * ONE_DECIMAL) / ONE_DECIMAL);
}

const KB = 1024;
const MB = KB * KB;
const GB = KB * MB;

export function formatBytes(bytes: number): string {
  if (bytes < MB) return `${Math.max(bytes === 0 ? 0 : 1, Math.round(bytes / KB))} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${(bytes / GB).toFixed(2)} GB`;
}
