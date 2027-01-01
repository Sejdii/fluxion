export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_CLOCK_DAY = 24;
export const MINUTES_PER_DAY = HOURS_PER_CLOCK_DAY * MINUTES_PER_HOUR;

export function minutesOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

export function timeOf(minutes: number): string {
  return `${twoDigits(Math.floor(minutes / MINUTES_PER_HOUR))}:${twoDigits(minutes % MINUTES_PER_HOUR)}`;
}

export const percentOfDay = (minutes: number) => `${(minutes / MINUTES_PER_DAY) * 100}%`;
