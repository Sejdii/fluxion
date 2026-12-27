import type { MetricResult } from '../domain/index.js';
import type { Query } from './query.js';

export function formatJson(query: Query, result: MetricResult): string {
  return `${JSON.stringify({ ...query, ...result }, null, 2)}\n`;
}
