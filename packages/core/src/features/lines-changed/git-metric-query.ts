import { agentRuleOf } from '../../agent-rule.js';
import type { AgentListSetting } from '../../agent-list.js';
import { DataError, UsageError } from '../../errors.js';
import type { DateRange } from '../../calendar/date-range.js';
import { bucketsOf, type PeriodBucket } from '../../calendar/periods.js';
import { resolvePeriods } from '../../calendar/resolve-periods.js';
import type { Sprint } from '../../calendar/sprint.js';
import { calendarDateOf } from '../../calendar/time-zone.js';
import { countedDays } from '../../calendar/counted-days.js';
import { gitProblemText, LINE_PARTS, type LinePart, type LineTotals } from '../../metrics/lines-changed.js';
import { gitMetrics } from '../../metrics/definitions/git.js';
import type { CommitMeasurement, CommitMetricDefinition, CommitValue } from '../../metrics/definitions/types.js';
import { dailyRate } from '../../metrics/daily-rate.js';
import type { MetricInfo } from '../../metrics/metric-info.js';
import { shallowNoteOf, type ShallowNote } from '../../metrics/shallow-note.js';
import { listMetricsOf, statisticsOf } from '../../metrics/registry.js';
import type { WorkSchedule } from '../../metrics/work-schedule.js';
import type {
  CommitActivity,
  GitHistorySource,
  GitRepository,
  GitRepositoryFinder,
} from '../../source/git-history-source.js';
import type { MetricResult, MetricRow } from '../../metrics/metric-result.js';

export interface GitHistoryPorts {
  history: GitHistorySource;
  repositories: GitRepositoryFinder;
  agentList?: Pick<AgentListSetting, 'get'> | undefined;
}

export interface GitMetricRequest {
  metric: string;
  statistic: string;
  period: string;
  part?: string | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  onlyAuthor?: boolean | undefined;
}

function partOf(text: string | undefined): LinePart {
  if (text === undefined) return 'changed';
  const part = LINE_PARTS.find((known) => known === text);
  if (!part) throw new UsageError(`Unknown part "${text}". Allowed: ${LINE_PARTS.join(', ')}`);
  return part;
}

interface Measure {
  unit: string | undefined;
  rateUnit: string | undefined;
  columnsOf(commits: CommitActivity[]): Partial<LineTotals>;
  readsAgents: boolean;
  totalOf(commits: CommitActivity[], measurement: CommitMeasurement): number | null;
  detailOf(commits: CommitActivity[], measurement: CommitMeasurement): string | undefined;
}

function checkStatistic(metric: MetricInfo, statistic: string): void {
  const allowed = statisticsOf(metric);
  if (!allowed.includes(statistic)) {
    throw new UsageError(
      `Metric "${metric.id}" does not support statistic "${statistic}". Allowed: ${allowed.join(', ')}`,
    );
  }
}

function definitionFor(metric: string): CommitMetricDefinition {
  const definition = gitMetrics.find(({ id }) => id === metric);
  if (definition) return definition;
  const available = listMetricsOf('git')
    .map(({ id }) => id)
    .join(', ');
  throw new UsageError(`Unknown metric "${metric}" for family "git". Available: ${available}`);
}

function valueOfPart({ value, variants }: CommitMetricDefinition, part: string | undefined): CommitValue {
  if (!variants) {
    if (part === undefined) return value;
    const accepting = gitMetrics.filter((metric) => metric.variants).map(({ id }) => id);
    throw new UsageError(`--part works only with "${accepting.join(', ')}"`);
  }
  const wanted = partOf(part);
  return variants.find((variant) => variant.part === wanted)?.value ?? value;
}

function checkOnlyAuthor(definition: CommitMetricDefinition, onlyAuthor: boolean | undefined): void {
  if (!onlyAuthor || definition.readsAgents) return;
  const accepting = gitMetrics.filter((metric) => metric.readsAgents).map(({ id }) => id);
  throw new UsageError(`--only-author works only with ${accepting.join(', ')}`);
}

function measureOf({ metric, statistic, part, onlyAuthor }: GitMetricRequest): Measure {
  const definition = definitionFor(metric);
  checkStatistic(definition, statistic);
  checkOnlyAuthor(definition, onlyAuthor);
  return {
    unit: definition.queryOmitsUnit ? undefined : definition.unit,
    rateUnit: definition.dailyRate?.unit,
    columnsOf: (commits) => definition.columns?.(commits) ?? {},
    readsAgents: definition.readsAgents ?? false,
    totalOf: valueOfPart(definition, part),
    detailOf: (commits, measurement) => definition.detail?.(commits, measurement),
  };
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

function rowOf(
  bucket: PeriodBucket<CommitActivity>,
  measure: Measure,
  measurement: CommitMeasurement,
  rate: RateBasis | null,
): MetricRow {
  const total = measure.totalOf(bucket.items, measurement);
  const perDay =
    rate && total !== null ? dailyRate(total, countedDays(bucket.span, rate.today, rate.workSchedule)) : null;
  const value = rate ? perDay : total;
  const detail = measure.detailOf(bucket.items, measurement);
  const row = {
    period: bucket.label,
    n: bucket.items.length,
    value,
    ...(detail ? { detail } : {}),
    ...measure.columnsOf(bucket.items),
  };
  const noValue = rate && perDay === null ? { noCountedDays: true as const } : {};
  return { ...row, ...noValue, ...(bucket.inProgress ? { inProgress: true as const } : {}) };
}

export async function queryGitMetric(
  ports: GitHistoryPorts,
  request: GitMetricRequest,
  now: Date,
): Promise<MetricResult> {
  const measure = measureOf(request);
  const { range, bucketing, today, timeZone } = resolvePeriods(request, now, false);
  const repositories = await ports.repositories.find();
  await checkAvailable(ports.history, repositories);
  const { commits, shallowNotes } = await readCommits(ports.history, repositories, range, timeZone);
  const perDay = request.statistic === 'perDay';
  const agents = await agentRuleOf(measure.readsAgents ? ports.agentList : undefined, request.onlyAuthor);
  const rows = bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) =>
    rowOf(bucket, measure, { agents }, perDay ? { today, workSchedule: request.workSchedule } : null),
  );
  const unit = perDay ? measure.rateUnit : measure.unit;
  return {
    range,
    ...(unit ? { unit } : {}),
    ...(request.workSchedule ? { workSchedule: request.workSchedule } : {}),
    ...(shallowNotes.length > 0 ? { shallowNotes } : {}),
    rows,
  };
}
