import { DataError, UsageError } from '../../errors.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, checkPeriod, checkWorkingDays, type PeriodBucket } from '../../calendar/periods.js';
import { resolveRange } from '../../calendar/range.js';
import { calendarDateOf, calendarZoneOf } from '../../calendar/time-zone.js';
import { countedDays } from '../../calendar/counted-days.js';
import {
  DAILY_RATE_UNIT,
  dailyRate,
  gitProblemText,
  linesChanged,
  linesOf,
  LINE_PARTS,
  type LinePart,
} from '../../metrics/lines-changed.js';
import { shallowNoteOf, type ShallowNote } from '../../metrics/shallow-note.js';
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

export interface ReadCommits {
  commits: CommitActivity[];
  shallowNotes: ShallowNote[];
}

const AFTER_ANY_COMMIT = '9999-12-31';

function oldestDate(commits: CommitActivity[], timeZone: string): string {
  return commits
    .map(({ committedAt }) => calendarDateOf(committedAt, timeZone))
    .reduce((oldest, date) => (date < oldest ? date : oldest), AFTER_ANY_COMMIT);
}

export async function readCommits(
  history: GitHistorySource,
  repositories: GitRepository[],
  range: DateRange,
  timeZone: string,
): Promise<ReadCommits> {
  const read = await Promise.all(
    repositories.map(async ({ path, name }) => {
      const [commits, shallow] = await Promise.all([history.defaultBranchCommits(path), history.isShallow(path)]);
      return { name, commits, shallow };
    }),
  );
  const shallowNotes = read
    .filter(({ shallow }) => shallow)
    .map(({ name, commits }) => shallowNoteOf(name, oldestDate(commits, timeZone)));
  const commits = read
    .flatMap((one) => one.commits)
    .filter(({ committedAt }) => {
      const date = calendarDateOf(committedAt, timeZone);
      return range.since <= date && date <= range.until;
    });
  return { commits, shallowNotes };
}

interface RateBasis {
  today: string;
  workSchedule: WorkSchedule | undefined;
}

function rowOf(bucket: PeriodBucket<CommitActivity>, part: LinePart, rate: RateBasis | null): MetricRow {
  const totals = linesOf(bucket.items);
  const perDay = rate && dailyRate(totals, part, countedDays(bucket.span, rate.today, rate.workSchedule));
  const value = rate ? perDay : linesChanged.headline(totals, part);
  const row = { period: bucket.label, n: bucket.items.length, value, ...totals };
  const noValue = rate && perDay === null ? { noCountedDays: true as const } : {};
  return { ...row, ...noValue, ...(bucket.inProgress ? { inProgress: true as const } : {}) };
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
  const { commits, shallowNotes } = await readCommits(ports.history, repositories, range, timeZone);
  const today = calendarDateOf(now, timeZone);
  const perDay = request.statistic === 'perDay';
  const rows = bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) =>
    rowOf(bucket, part, perDay ? { today, workSchedule: request.workSchedule } : null),
  );
  return {
    range,
    unit: perDay ? DAILY_RATE_UNIT : 'lines',
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(shallowNotes.length > 0 ? { shallowNotes } : {}),
    rows,
  };
}
