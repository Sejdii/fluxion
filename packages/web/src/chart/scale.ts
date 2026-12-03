const HOUR_STEPS = [0.25, 0.5, 1, 2, 3, 6, 12, 24, 48, 96, 192, 384, 768];
const NICE = [1, 2, 5, 10];
const TICKS = 5;
const HEADROOM = 1.05;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const HOURS_SHOWN_AS_DAYS = 96;

export interface Scale {
  max: number;
  ticks: number[];
}

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return (NICE.find((factor) => factor * magnitude >= raw) ?? 10) * magnitude;
}

function stepOf(top: number, unit: string | undefined): number {
  if (unit === 'hours') return HOUR_STEPS.find((step) => step * TICKS >= top) ?? niceStep(top / TICKS);
  return Math.max(1, niceStep(top / TICKS));
}

export function scaleOf(peak: number, unit: string | undefined): Scale {
  const top = Math.max(peak, 1) * HEADROOM;
  const step = stepOf(top, unit);
  const count = Math.ceil(top / step);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) };
}

function hoursTick(value: number, max: number): string {
  if (max >= HOURS_SHOWN_AS_DAYS) return `${+(value / HOURS_PER_DAY).toFixed(1)}d`;
  if (value < 1) return `${Math.round(value * MINUTES_PER_HOUR)}m`;
  return `${+value.toFixed(2)}h`;
}

export function tickLabel(value: number, max: number, unit: string | undefined): string {
  if (value === 0) return '0';
  return unit === 'hours' ? hoursTick(value, max) : (+value.toFixed(2)).toLocaleString('en-US');
}
