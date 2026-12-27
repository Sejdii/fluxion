const MINUTES_PER_HOUR = 60;
const DURATIONS_IN_DAYS_FROM = 2;
const ONE_DECIMAL_BELOW = 10;
const DEFAULT_DECIMALS = 1;
export const NO_VALUE = '—';

export interface Scale {
  hours: number;
  decimals?: Readonly<Record<string, number>> | undefined;
}

function hours(value: number, day: Scale): string {
  if (value < 1) return `${Math.round(value * MINUTES_PER_HOUR)}m`;
  if (value >= DURATIONS_IN_DAYS_FROM * day.hours) return `${(value / day.hours).toFixed(1)}d`;
  return `${value < ONE_DECIMAL_BELOW ? value.toFixed(1) : Math.round(value)}h`;
}

export function formatValue(unit: string | undefined, value: number | null | undefined, day: Scale): string {
  if (value === null || value === undefined) return NO_VALUE;
  if (unit === 'hours') return hours(value, day);
  if (unit === 'share') return `${value}%`;
  const scale = 10 ** (day.decimals?.[unit ?? ''] ?? DEFAULT_DECIMALS);
  return Number.isInteger(value) ? value.toLocaleString('en-US') : String(Math.round(value * scale) / scale);
}
