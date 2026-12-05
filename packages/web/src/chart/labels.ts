const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR_LENGTH = 4;
const MONTH_LENGTH = 7;
const LABEL_SLOT_PX = 72;

export function periodLabel(period: string, first: boolean): string {
  if (period.length === YEAR_LENGTH) return period;
  const month = MONTHS[Number(period.slice(5, MONTH_LENGTH)) - 1] ?? '';
  if (period.length === MONTH_LENGTH)
    return first || period.endsWith('-01') ? `${month} ${period.slice(0, YEAR_LENGTH)}` : month;
  return `${Number(period.slice(MONTH_LENGTH + 1))} ${month}`;
}

export function hasValueLabels(period: string): boolean {
  return period.length <= MONTH_LENGTH;
}

export function labelledIndexes(count: number, plotWidth: number): number[] {
  const every = Math.ceil(count / Math.max(2, Math.floor(plotWidth / LABEL_SLOT_PX)));
  return Array.from({ length: count }, (_, index) => index).filter((index) => (count - 1 - index) % every === 0);
}
