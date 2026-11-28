import { countMergedAcross } from '../../repositories/pooled-reads.js';
import { resolveHistories } from '../../repositories/migration.js';
import type { DateRange } from '../../calendar/date-range.js';
import type { MetricPorts } from '../../repositories/ports.js';
import { resolveRange } from '../../calendar/range.js';
import { findOnOneHost } from '../../repositories/hosts.js';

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
  const repositories = await findOnOneHost(ports.repositories, ports.migrations);
  const { histories } = await resolveHistories(ports.pullRequests, repositories, ports.migrations);
  return { range, count: await countMergedAcross(ports.pullRequests, histories, range) };
}
