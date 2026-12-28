import { isLowSample } from '#src/domain/statistics/low-sample.ts';

const P90_RANK = 0.9;
const DECIMALS = 100;

export type Statistic = 'median' | 'p90' | 'total' | 'perDay' | 'share';

function meanOf(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function rounded(value: number): number {
  return Math.round(value * DECIMALS) / DECIMALS;
}

function median(sorted: number[]): number {
  return meanOf(sorted.slice(Math.ceil(sorted.length / 2) - 1, Math.floor(sorted.length / 2) + 1));
}

export function medianOf(values: number[]): number {
  return median([...values].sort((a, b) => a - b));
}

function p90(sorted: number[]): number {
  const rank = Math.ceil(P90_RANK * sorted.length);
  return meanOf(sorted.slice(rank - 1, rank));
}

export function summarize(values: number[], statistic: Statistic): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  if (statistic === 'p90') return isLowSample(values.length) ? undefined : rounded(p90(sorted));
  return rounded(median(sorted));
}
