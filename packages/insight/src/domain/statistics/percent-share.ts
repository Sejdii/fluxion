const PERCENT = 100;
const DECIMALS = 10;

export function percentShare(part: number, whole: number): number | undefined {
  return whole === 0 ? undefined : Math.round((part / whole) * PERCENT * DECIMALS) / DECIMALS;
}
