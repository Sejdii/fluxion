export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function utcDay(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

export const DAY_MS = 24 * 60 * 60 * 1000;

function shifted(date: string, days: number): string {
  return isoDate(new Date(utcDay(date).getTime() + days * DAY_MS));
}

export function dayBefore(date: string): string {
  return shifted(date, -1);
}

export function dayAfter(date: string): string {
  return shifted(date, 1);
}

export function dayCount({ since, until }: { since: string; until: string }): number {
  return (utcDay(until).getTime() - utcDay(since).getTime()) / DAY_MS + 1;
}
