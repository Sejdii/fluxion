import { DataError, UsageError } from '../../errors.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, checkPeriod, checkWorkingDays } from '../../calendar/periods.js';
import { resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import { gitProblemText, linesChanged, linesOf, LINE_PARTS, type LinePart } from '../../metrics/lines-changed.js';
import { statisticsOf } from '../../metrics/registry.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import type {
  CommitActivity,
  GitHistorySource,
  GitRepository,
  GitRepositoryFinder,
} from '../../source/git-history-source.js';
import type { MetricResult, MetricRow } from '../../metrics/metric-result.js';

export interface LinesChangedPorts {
  history: GitHistorySource;
  repositories: GitRepositoryFinder;
}

export interface LinesChangedRequest {
  statistic: string;
  period: string;
  part?: string | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
}

function partOf(text: string | undefined): LinePart {
  if (text === undefined) return 'changed';
  const part = LINE_PARTS.find((known) => known === text);
  if (!part) throw new UsageError(`Unknown part "${text}". Allowed: ${LINE_PARTS.join(', ')}`);
  return part;
}

function checkStatistic(statistic: string): void {
  const allowed = statisticsOf(linesChanged);
  if (!allowed.includes(statistic)) {
    throw new UsageError(
      `Metric "${linesChanged.id}" does not support statistic "${statistic}". Allowed: ${allowed.join(', ')}`,
    );
  }
}

export async function checkAvailable(history: GitHistorySource, repositories: GitRepository[]): Promise<void> {
  const problems = await Promise.all(
    repositories.map(async ({ path, name }) => {
      const problem = await history.problemWith(path);
      return problem ? gitProblemText(name, problem) : null;
    }),
  );
  const reasons = problems.filter((reason): reason is string => reason !== null);
  if (reasons.length > 0) throw new DataError(`Git history is unavailable: ${reasons.join('; ')}`);
}

export async function commitsIn(
  history: GitHistorySource,
  repositories: GitRepository[],
  range: DateRange,
  timeZone: string,
): Promise<CommitActivity[]> {
  const all = await Promise.all(repositories.map(({ path }) => history.defaultBranchCommits(path)));
  return all.flat().filter(({ committedAt }) => {
    const date = calendarDateOf(committedAt, timeZone);
    return range.since <= date && date <= range.until;
  });
}

export async function queryLinesChanged(
  ports: LinesChangedPorts,
  request: LinesChangedRequest,
  now: Date,
): Promise<MetricResult> {
  checkStatistic(request.statistic);
  const part = partOf(request.part);
  checkPeriod(request.period);
  const timeZone = calendarZoneOf(request.workSchedule);
  const range = resolveRange(request.period, request.since, request.until, calendarDateOf(now, timeZone));
  const bucketing = { period: request.period, range, workSchedule: request.workSchedule };
  checkWorkingDays(bucketing);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const commits = await commitsIn(ports.history, repositories, range, timeZone);
  const rows = bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket): MetricRow => {
    const totals = linesOf(bucket.items);
    const row = { period: bucket.label, n: bucket.items.length, value: linesChanged.headline(totals, part), ...totals };
    return bucket.inProgress ? { ...row, inProgress: true as const } : row;
  });
  return { range, unit: 'lines', ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}), rows };
}
