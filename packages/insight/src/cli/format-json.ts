import type { MetricResult } from '../domain/index.ts';
import type { Query } from './query.ts';

export function formatJson(query: Query, result: MetricResult): string {
  return `${JSON.stringify({ ...query, ...result }, null, 2)}\n`;
}
