export function dailyRate(total: number, days: number): number | null {
  return days === 0 ? null : total / days;
}
