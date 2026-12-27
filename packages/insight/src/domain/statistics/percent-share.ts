const PERCENT = 100;
const DECIMALS = 10;

export function percentShare(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * PERCENT * DECIMALS) / DECIMALS;
}
