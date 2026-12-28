import { agentRuleOf } from '#src/domain/metrics/agent-commits.ts';
import type { AgentListSetting } from '@fluxion/people';
import {
  DataError,
  UsageError,
  type DateRange,
  bucketsOf,
  type PeriodBucket,
  resolvePeriods,
  type ResolvedPeriods,
  type Sprint,
  calendarDateOf,
  countedDays,
  workingCalendarOf,
  type PublicHolidays,
  type WorkingCalendar,
  type WorkSchedule,
} from '@fluxion/insight';
import { gitProblemText, type LineTotals } from '#src/domain/metrics/lines-changed.ts';
import { gitMetrics } from '#src/domain/metrics/definitions/git.ts';
import type {
  CommitMeasurement,
  CommitMetricDefinition,
  CommitValue,
  GitMetricDefinition,
  SizeMetricDefinition,
} from '#src/domain/metrics/definitions/types.ts';
import { sizeRowOf, type DatedDelta } from '#src/domain/metrics/total-lines.ts';
import { dailyRate } from '#src/domain/metrics/daily-rate.ts';
import { checkOptions, type MetricInfo, type MetricOptions } from '@fluxion/insight';
import { shallowNoteOf, type ShallowNote } from '#src/domain/metrics/shallow-note.ts';
import type {
  CommitActivity,
  GitHistorySource,
  GitRepository,
  GitRepositoryFinder,
  LineDelta,
} from '#src/domain/git-history-source.ts';
import type { GitMetricResult, GitMetricRow } from '#src/domain/metrics/git-result.ts';

export interface GitHistoryPorts {
  history: GitHistorySource;
  repositories: GitRepositoryFinder;
  agentList?: Pick<AgentListSetting, 'get'> | undefined;
  publicHolidays: PublicHolidays;
}

export interface GitMetricRequest {
  metric: string;
  statistic: string;
  period: string;
  options?: MetricOptions | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
}

interface Measure {
  unit: string | undefined;
  rateUnit: string | undefined;
  columnsOf(commits: CommitActivity[]): Partial<LineTotals>;
  readsAgents: boolean;
  totalOf(commits: CommitActivity[], measurement: CommitMeasurement): number | undefined;
  detailOf(commits: CommitActivity[], measurement: CommitMeasurement): string | undefined;
}

function checkStatistic(metric: MetricInfo, statistic: string): void {
  const allowed: readonly string[] = metric.statistics;
  if (!allowed.includes(statistic)) {
    throw new UsageError(
      `Metric "${metric.id}" does not support statistic "${statistic}". Allowed: ${allowed.join(', ')}`,
    );
  }
}

function definitionFor(metric: string): GitMetricDefinition {
  const definition = gitMetrics.find(({ id }) => id === metric);
  if (definition) return definition;
  const available = gitMetrics.map(({ id }) => id).join(', ');
  throw new UsageError(`Unknown metric "${metric}" for family "git". Available: ${available}`);
}

function chosenValue({ value, variants = [] }: CommitMetricDefinition, options: MetricOptions = {}): CommitValue {
  const chosen = variants.find(({ selectedBy }) => options[selectedBy.option] === selectedBy.value);
  return chosen?.value ?? value;
}

function askedDefinition({ metric, statistic, options }: GitMetricRequest): GitMetricDefinition {
  const definition = definitionFor(metric);
  checkStatistic(definition, statistic);
  checkOptions({ family: gitMetrics, metric: definition, options });
  return definition;
}

function measureOf(definition: CommitMetricDefinition, options: MetricOptions | undefined): Measure {
  return {
    unit: definition.queryOmitsUnit ? undefined : definition.unit,
    rateUnit: definition.dailyRate?.unit,
    columnsOf: (commits) => definition.columns?.(commits) ?? {},
    readsAgents: definition.readsAgents ?? false,
    totalOf: chosenValue(definition, options),
    detailOf: (commits, measurement) => definition.detail?.(commits, measurement),
  };
}

export async function checkAvailable(history: GitHistorySource, repositories: GitRepository[]): Promise<void> {
  const problems = await Promise.all(
    repositories.map(async ({ path, name }) => {
      const problem = await history.problemWith(path);
      return problem ? gitProblemText(name, problem) : undefined;
    }),
  );
  const reasons = problems.filter((reason): reason is string => reason !== undefined);
  if (reasons.length > 0) throw new DataError(`Git history is unavailable: ${reasons.join('; ')}`);
}

export interface ReadCommits {
  commits: CommitActivity[];
  shallowNotes: ShallowNote[];
}

const AFTER_ANY_COMMIT = '9999-12-31';

function oldestDate(entries: LineDelta[], timeZone: string): string {
  return entries
    .map(({ committedAt }) => calendarDateOf(committedAt, timeZone))
    .reduce((oldest, date) => (date < oldest ? date : oldest), AFTER_ANY_COMMIT);
}

async function readPooled<Entry extends LineDelta>(
  history: GitHistorySource,
  repositories: GitRepository[],
  readOne: (path: string) => Promise<Entry[]>,
  timeZone: string,
): Promise<{ entries: Entry[]; shallowNotes: ShallowNote[] }> {
  const read = await Promise.all(
    repositories.map(async ({ path, name }) => {
      const [entries, shallow] = await Promise.all([readOne(path), history.isShallow(path)]);
      return { name, entries, shallow };
    }),
  );
  const shallowNotes = read
    .filter(({ shallow }) => shallow)
    .map(({ name, entries }) => shallowNoteOf(name, oldestDate(entries, timeZone)));
  return { entries: read.flatMap((one) => one.entries), shallowNotes };
}

function within({ since, until }: DateRange, date: string): boolean {
  return since <= date && date <= until;
}

export async function readCommits(
  history: GitHistorySource,
  repositories: GitRepository[],
  range: DateRange,
  timeZone: string,
): Promise<ReadCommits> {
  const readOne = (path: string) => history.defaultBranchCommits(path);
  const { entries, shallowNotes } = await readPooled(history, repositories, readOne, timeZone);
  const commits = entries.filter(({ committedAt }) => within(range, calendarDateOf(committedAt, timeZone)));
  return { commits, shallowNotes };
}

export async function readLineDeltas(
  history: GitHistorySource,
  repositories: GitRepository[],
  timeZone: string,
): Promise<{ deltas: DatedDelta[]; shallowNotes: ShallowNote[] }> {
  const readOne = (path: string) => history.defaultBranchLineDeltas(path);
  const { entries, shallowNotes } = await readPooled(history, repositories, readOne, timeZone);
  const deltas = entries.map((delta) => ({ ...delta, date: calendarDateOf(delta.committedAt, timeZone) }));
  return { deltas, shallowNotes };
}

interface RateBasis {
  today: string;
  calendar: WorkingCalendar;
}

function rowOf(
  bucket: PeriodBucket<CommitActivity>,
  measure: Measure,
  measurement: CommitMeasurement,
  rate: RateBasis | undefined,
): GitMetricRow {
  const total = measure.totalOf(bucket.items, measurement);
  const perDay =
    rate && total !== undefined ? dailyRate(total, countedDays(bucket.span, rate.today, rate.calendar)) : undefined;
  const value = rate ? perDay : total;
  const detail = measure.detailOf(bucket.items, measurement);
  const row = {
    period: bucket.label,
    n: bucket.items.length,
    value,
    ...(detail ? { detail } : {}),
    ...measure.columnsOf(bucket.items),
  };
  const noValue = rate && perDay === undefined ? { noCountedDays: true as const } : {};
  return { ...row, ...noValue, ...(bucket.inProgress ? { inProgress: true as const } : {}) };
}

interface Answered {
  unit: string | undefined;
  shallowNotes: ShallowNote[];
  rows: GitMetricRow[];
}

function resultOf(
  { range }: ResolvedPeriods,
  { workSchedule }: GitMetricRequest,
  { unit, shallowNotes, rows }: Answered,
): GitMetricResult {
  return {
    range,
    ...(unit ? { unit } : {}),
    ...(workSchedule ? { workSchedule } : {}),
    ...(shallowNotes.length > 0 ? { shallowNotes } : {}),
    rows,
  };
}

async function availableRepositories({ history, repositories }: GitHistoryPorts): Promise<GitRepository[]> {
  const found = await repositories.find();
  await checkAvailable(history, found);
  return found;
}

async function querySizeMetric(
  ports: GitHistoryPorts,
  definition: SizeMetricDefinition,
  request: GitMetricRequest,
  now: Date,
): Promise<GitMetricResult> {
  const periods = resolvePeriods(
    { ...request, calendar: workingCalendarOf(request.workSchedule, ports.publicHolidays) },
    now,
    false,
  );
  const { range, bucketing, timeZone } = periods;
  const repositories = await availableRepositories(ports);
  const { deltas, shallowNotes } = await readLineDeltas(ports.history, repositories, timeZone);
  const inRange = deltas.filter(({ date }) => within(range, date));
  const buckets = bucketsOf(bucketing, inRange, now, ({ committedAt }) => committedAt);
  const rows = buckets.map((bucket) => sizeRowOf(deltas, bucket));
  return resultOf(periods, request, { unit: definition.unit, shallowNotes, rows });
}

async function queryCommitMetric(
  ports: GitHistoryPorts,
  definition: CommitMetricDefinition,
  request: GitMetricRequest,
  now: Date,
): Promise<GitMetricResult> {
  const measure = measureOf(definition, request.options);
  const periods = resolvePeriods(
    { ...request, calendar: workingCalendarOf(request.workSchedule, ports.publicHolidays) },
    now,
    false,
  );
  const { range, bucketing, today, timeZone } = periods;
  const repositories = await availableRepositories(ports);
  const { commits, shallowNotes } = await readCommits(ports.history, repositories, range, timeZone);
  const perDay = request.statistic === 'perDay';
  const agents = await agentRuleOf(measure.readsAgents ? ports.agentList : undefined, request.options);
  const rows = bucketsOf(bucketing, commits, now, ({ committedAt }) => committedAt).map((bucket) =>
    rowOf(bucket, measure, { agents }, perDay ? { today, calendar: bucketing.calendar } : undefined),
  );
  const unit = perDay ? measure.rateUnit : measure.unit;
  return resultOf(periods, request, { unit, shallowNotes, rows });
}

export async function queryGitMetric(
  ports: GitHistoryPorts,
  request: GitMetricRequest,
  now: Date,
): Promise<GitMetricResult> {
  const definition = askedDefinition(request);
  return definition.reads
    ? querySizeMetric(ports, definition, request, now)
    : queryCommitMetric(ports, definition, request, now);
}
