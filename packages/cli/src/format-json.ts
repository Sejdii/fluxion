import type { MetricResult } from '@fluxion/core';
import type { Query } from './format-lines.js';

export function formatJson(query: Query, result: MetricResult): string {
  return `${JSON.stringify({ ...query, ...result }, null, 2)}\n`;
}
