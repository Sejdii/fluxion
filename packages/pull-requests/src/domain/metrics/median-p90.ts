import { summarize } from '@fluxion/insight';

export interface MedianP90 {
  median?: number;
  p90?: number;
}

export function medianP90Of(values: number[]): MedianP90 {
  const median = summarize(values, 'median');
  const p90 = summarize(values, 'p90');
  return { ...(median === undefined ? {} : { median }), ...(p90 === undefined ? {} : { p90 }) };
}
