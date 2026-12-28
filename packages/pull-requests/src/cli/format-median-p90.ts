import type { MedianP90 } from '#src/domain/index.ts';
import { NO_VALUE } from '@fluxion/insight/cli';

function cellOf(value: number | undefined, unit: string | undefined): string {
  if (value === undefined) return NO_VALUE;
  return unit === 'hours' ? `${value}h` : String(value);
}

export function medianP90Cells(
  { median, p90 }: MedianP90,
  lowSample: true | undefined,
  unit: string | undefined,
): string[] {
  const flag = lowSample ? ' (low n)' : '';
  return [`${cellOf(median, unit)}${flag}`, cellOf(p90, unit)];
}
