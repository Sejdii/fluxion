import type { PullRequestMetricResult } from '#src/domain/index.ts';
import type { Query } from '@fluxion/insight/cli';

export function formatReadingJson(
  query: Query,
  { range, unit, workSchedule, migration, damaged }: PullRequestMetricResult,
  reading: object,
): string {
  const json = {
    ...query,
    range,
    ...(unit ? { unit } : {}),
    ...(workSchedule ? { workSchedule } : {}),
    ...(migration ? { migration } : {}),
    ...(damaged ? { damaged } : {}),
    ...reading,
  };
  return `${JSON.stringify(json, null, 2)}\n`;
}
