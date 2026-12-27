import { medianOf } from '#src/domain/statistics/statistics.ts';

const VARIANCE_DIVISOR = 18;

function varianceTerm(count: number): number {
  return count * (count - 1) * (2 * count + 5);
}

function pairSignSum(values: number[]): number {
  return values.reduce(
    (sum, earlier, index) =>
      sum + values.slice(index + 1).reduce((inner, later) => inner + Math.sign(later - earlier), 0),
    0,
  );
}

function tieCounts(values: number[]): number[] {
  const counts = new Map<number, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts.values()];
}

export function mannKendallScore(values: number[]): number {
  const sum = pairSignSum(values);
  const ties = tieCounts(values).reduce((total, count) => total + varianceTerm(count), 0);
  const variance = (varianceTerm(values.length) - ties) / VARIANCE_DIVISOR;
  return (sum - Math.sign(sum)) / Math.sqrt(variance);
}

export interface FitPoint {
  x: number;
  y: number;
}

export function theilSenLine(points: FitPoint[]): (x: number) => number {
  const slopes = points.flatMap((a, index) => points.slice(index + 1).map((b) => (b.y - a.y) / (b.x - a.x)));
  const slope = medianOf(slopes);
  const intercept = medianOf(points.map(({ x, y }) => y - slope * x));
  return (x) => intercept + slope * x;
}
