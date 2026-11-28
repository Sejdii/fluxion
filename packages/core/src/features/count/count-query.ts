import { selectedHistoryOf } from '../../repositories/selected-history.js';
import type { DateRange } from '../../calendar/date-range.js';
import type { MetricPorts } from '../../metric-ports.js';
import { resolveRange } from '../../calendar/range.js';

export interface CountRequest {
  since?: string | undefined;
  until?: string | undefined;
}

export interface PullRequestCount {
  range: DateRange;
  count: number;
}

export async function queryPullRequestCount(ports: MetricPorts, request: CountRequest, now: Date): Promise<PullRequestCount> {
  const range = resolveRange('monthly', request.since, request.until, now);
  const history = await selectedHistoryOf(ports);
  return { range, count: await history.countIn(range) };
}
