const HOUR_STEPS = [0.25, 0.5, 1, 2, 3, 6, 12];
const DAY_STEPS = [1, 2, 4, 8, 16, 32];
const NICE = [1, 2, 5, 10];
const TICKS = 5;
const HEADROOM = 1.05;
const MINUTES_PER_HOUR = 60;
const CLOCK_DAY_HOURS = 24;
const TICKS_IN_DAYS_FROM = 4;

export interface Scale {
  max: number;
  ticks: number[];
}

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  return (NICE.find((factor) => factor * magnitude >= raw) ?? 10) * magnitude;
}

function hoursStepsOf(dayHours: number): number[] {
  const inDays = TICKS_IN_DAYS_FROM * dayHours;
  return [...HOUR_STEPS.filter((step) => step * TICKS < inDays), ...DAY_STEPS.map((days) => days * dayHours)];
}

function stepOf(top: number, unit: string | undefined, dayHours: number): number {
  if (unit === 'hours') return hoursStepsOf(dayHours).find((step) => step * TICKS >= top) ?? niceStep(top / TICKS);
  return Math.max(1, niceStep(top / TICKS));
}

export function scaleOf(peak: number, unit?: string, dayHours = CLOCK_DAY_HOURS): Scale {
  const top = Math.max(peak, 1) * HEADROOM;
  const step = stepOf(top, unit, dayHours);
  const count = Math.ceil(top / step);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) };
}

function hoursTick(value: number, max: number, dayHours: number): string {
  if (max >= TICKS_IN_DAYS_FROM * dayHours) return `${+(value / dayHours).toFixed(1)}d`;
  if (value < 1) return `${Math.round(value * MINUTES_PER_HOUR)}m`;
  return `${+value.toFixed(2)}h`;
}

export function tickLabel(value: number, max: number, unit: string | undefined, dayHours = CLOCK_DAY_HOURS): string {
  if (value === 0) return '0';
  return unit === 'hours' ? hoursTick(value, max, dayHours) : (+value.toFixed(2)).toLocaleString('en-US');
}
