import { selectedHistoryOf } from '#src/domain/repositories/selected-history.ts';
import { type DateRange, resolveRange, calendarDateOf, calendarZoneOf, type WorkSchedule } from '@fluxion/insight';
import type { MetricPorts } from '#src/domain/metric-ports.ts';

export interface CountRequest {
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

export interface PullRequestCount {
  range: DateRange;
  count: number;
}

export async function queryPullRequestCount(
  ports: MetricPorts,
  request: CountRequest,
  now: Date,
): Promise<PullRequestCount> {
  const timeZone = calendarZoneOf(request.workSchedule);
  const range = resolveRange('monthly', request.since, request.until, calendarDateOf(now, timeZone));
  const history = await selectedHistoryOf(ports, timeZone);
  return { range, count: await history.countIn(range) };
}
