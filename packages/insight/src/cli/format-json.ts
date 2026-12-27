import type { MetricResult } from '#src/domain/index.ts';
import type { Query } from '#src/cli/query.ts';

export function formatJson(query: Query, result: MetricResult): string {
  return `${JSON.stringify({ ...query, ...result }, null, 2)}\n`;
}
