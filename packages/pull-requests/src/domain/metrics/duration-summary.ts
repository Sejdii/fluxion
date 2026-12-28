import { summarize } from '@fluxion/insight';

export interface DurationSummary {
  median?: number;
  p90?: number;
}

export function durationSummaryOf(hours: number[]): DurationSummary {
  const median = summarize(hours, 'median');
  const p90 = summarize(hours, 'p90');
  return { ...(median === undefined ? {} : { median }), ...(p90 === undefined ? {} : { p90 }) };
}
