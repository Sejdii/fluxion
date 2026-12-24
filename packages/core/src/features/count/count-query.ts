import { selectedHistoryOf } from '../../repositories/selected-history.js';
import type { DateRange } from '../../calendar/date-range.js';
import type { MetricPorts } from '../../metric-ports.js';
import { resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import type { WorkSchedule } from '../../calendar/work-schedule.js';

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
