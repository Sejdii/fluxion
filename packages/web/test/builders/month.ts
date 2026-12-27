import type { DateRange } from '@fluxion/insight';

export function monthOf(period: string): DateRange {
  const [year, month] = period.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { since: `${period}-01`, until: `${period}-${lastDay}` };
}
