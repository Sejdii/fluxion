import type { Weekday } from '#src/domain/index.ts';

export function weekdayLabel(weekday: Weekday): string {
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}`;
}
