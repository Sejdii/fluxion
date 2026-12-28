export function dailyRate(total: number, days: number): number | undefined {
  return days === 0 ? undefined : total / days;
}
