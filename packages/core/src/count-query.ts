import { namingFailures, resolveHistories, type RepositoryHistory } from './migration.js';
import type { DateRange, PullRequestSource } from './pull-request-source.js';
import { overlapOf } from './read-window.js';
import type { MetricPorts } from './query-metric.js';
import { resolveRange } from './range.js';
import { findOnOneHost } from './hosts.js';

export interface CountRequest {
  since?: string | undefined;
  until?: string | undefined;
}

export interface PullRequestCount {
  range: DateRange;
  count: number;
}

export async function countMergedAcross(source: PullRequestSource, histories: RepositoryHistory[], range: DateRange): Promise<number> {
  const counts = await Promise.all(
    histories.flatMap((history) =>
      history.reads.map(async (read) => {
        const readable = overlapOf(range, read.window);
        return readable ? namingFailures(history, read, () => source.countMergedPullRequests(read.location, readable)) : 0;
      }),
    ),
  );
  return counts.reduce((sum, count) => sum + count, 0);
}

export async function queryPullRequestCount(ports: MetricPorts, request: CountRequest, now: Date): Promise<PullRequestCount> {
  const range = resolveRange('monthly', request.since, request.until, now);
  const repositories = await findOnOneHost(ports.repositories, ports.migrations);
  const { histories } = await resolveHistories(ports.pullRequests, repositories, ports.migrations);
  return { range, count: await countMergedAcross(ports.pullRequests, histories, range) };
}
