import type { ScheduleChoice } from '#src/dashboard-settings.ts';

export function calendarZone(choice: ScheduleChoice, serverTimeZone: string | null): string | null {
  if (choice === 'off') return null;
  return choice === undefined ? serverTimeZone : choice.timeZone;
}

function dateParts(now: Date, timeZone: string): Intl.DateTimeFormatPart[] {
  const options = { year: 'numeric', month: 'numeric', day: 'numeric' } as const;
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone }).formatToParts(now);
  } catch {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).formatToParts(now);
  }
}

export function calendarToday(now: Date, timeZone: string | null): Date {
  const fields = Object.fromEntries(
    dateParts(now, timeZone ?? 'UTC').map((part) => [part.type, Number(part.value)]),
  ) as Record<'year' | 'month' | 'day', number>;
  return new Date(Date.UTC(fields.year, fields.month - 1, fields.day));
}
