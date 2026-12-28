import type { DurationSummary } from '#src/domain/index.ts';
import { NO_VALUE } from '@fluxion/insight/cli';

function hoursCell(hours: number | undefined): string {
  return hours === undefined ? NO_VALUE : `${hours}h`;
}

export function durationCells({ median, p90 }: DurationSummary, lowSample: true | undefined): string[] {
  const flag = lowSample && median !== undefined ? ' (low n)' : '';
  return [`${hoursCell(median)}${flag}`, hoursCell(p90)];
}
