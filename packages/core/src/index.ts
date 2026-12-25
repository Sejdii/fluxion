export { LOW_SAMPLE_THRESHOLD, isLowSample } from './metrics/low-sample.js';
export type { FormerHost, FormerRepository, Migration, MigrationFacts, ReadDates } from './repositories/migration.js';
export { DataError, UsageError } from './errors.js';
export type { ExportReader, ExportSlot, ExportStore, RepositoryExport } from './repositories/export-store.js';
export { locationName, parseLocationName, sameText } from './repositories/location.js';
export { checkMigrations, InvalidMigrationError } from './repositories/check-migrations.js';
export type { MigrationBreach } from './repositories/check-migrations.js';
export { InMemoryExportStore } from './repositories/in-memory-export-store.js';
export { exportFormerHistory } from './features/export-history/export-history.js';
export type { ExportOutcome, ExportPorts, ExportRequest } from './features/export-history/export-history.js';
export { InMemoryPullRequestSource, InMemoryRepositoryFinder } from './source/in-memory-pull-request-source.js';
export type {
  Actor,
  CommitAuthor,
  DraftEvent,
  FetchedPullRequest,
  PullRequestActivity,
  PullRequestSource,
  RepositoryFinder,
  RepositoryRef,
  ReviewActivity,
  ReviewSubmission,
} from './source/pull-request-source.js';
export type { DateRange, InstantRange, ReadWindow } from './calendar/date-range.js';
export { PERIODS } from './calendar/range.js';
export type { Period, QueryPeriod } from './calendar/range.js';
export { NoSprintError, isValidSprint } from './calendar/sprint.js';
export { ReversedRangeError } from './calendar/range.js';
export { MixedHostsError } from './repositories/hosts.js';
export { StaleExportError } from './repositories/exported-history.js';
export type { StaleExport } from './repositories/exported-history.js';
export { resetSprint, setSprint, showSprint, sprintOfPeriod } from './features/sprint/sprint-use-cases.js';
export { addAgent, listAgents, removeAgent, resetAgents } from './features/agent-list/agent-list-use-cases.js';
export type { ShownSprint, Sprint } from './calendar/sprint.js';
export { InMemorySprintSetting } from './sprint-setting.js';
export type { SprintSetting } from './sprint-setting.js';
export { queryMetric } from './features/query-metric/query-metric.js';
export type { MetricPorts } from './metric-ports.js';
export type { MetricRequest } from './features/query-metric/query-metric.js';
export type { MetricResult, MetricRow } from './metrics/metric-result.js';
export { OptionNotAcceptedError } from './metrics/metric-option.js';
export type { DeclaredMetricOption, MetricOption, MetricOptions } from './metrics/metric-option.js';
export { isInWorkingTime, listFamilies, listMetricOptions, listMetrics, listMetricsOf } from './metrics/registry.js';
export type { MetricSummary, MetricValue } from './metrics/registry.js';
export { InMemoryCache } from './caching/cache.js';
export {
  DAMAGED_ENTRY,
  InMemoryLocalCache,
  MISSING_ENTRY,
  OUTDATED_ENTRY,
  usageByRepository,
} from './caching/local-cache.js';
export type {
  CachedMonth,
  LocalCache,
  LocalCacheReader,
  LocalEntry,
  MonthUsage,
  RepositoryUsage,
  WriteOptions,
} from './caching/local-cache.js';
export type { Cache } from './caching/cache.js';
export { damagedEntriesWarning, DamagedEntryLog } from './caching/damaged-entries.js';
export type { DamagedEntries } from './caching/damaged-entries.js';
export {
  ANY_FREE_PORT,
  BUILT_IN_PORT,
  InMemoryDefaultPortSetting,
  MAX_PORT,
  MIN_DEFAULT_PORT,
  isValidDefaultPort,
} from './default-port.js';
export type { DefaultPort, DefaultPortSetting } from './default-port.js';
export {
  chooseDashboardPort,
  resetDefaultPort,
  setDefaultPort,
  showDefaultPort,
} from './features/dashboard-port/dashboard-port-use-cases.js';
export type { ShownDefaultPort } from './features/dashboard-port/dashboard-port-use-cases.js';
export { autoSaving, InMemoryAutoSaveSetting, withoutSaving } from './caching/auto-save.js';
export type { AutoSaveSetting, LocalMonths } from './caching/auto-save.js';
export { CachingPullRequestSource, IN_PROGRESS_TTL_MINUTES } from './caching/caching-pull-request-source.js';
export { displayName, repositoryKey } from './source/pull-request-source.js';
export { explainPullRequest } from './features/explain/explain-pull-request.js';
export type {
  ExplainPorts,
  ExplainRequest,
  Explanation,
  PullRequestFacts,
} from './features/explain/explain-pull-request.js';
export type { FirstResponse } from './metrics/review-time.js';
export { queryPullRequestCount } from './features/count/count-query.js';
export type { CountRequest, PullRequestCount } from './features/count/count-query.js';
export { queryLocalCacheCoverage } from './features/dashboard/dashboard-query.js';
export type { DashboardProgress, ProgressListener } from './features/dashboard/dashboard-progress.js';
export type {
  Dashboard,
  DashboardMetric,
  DashboardPorts,
  DashboardRequest,
  DashboardRow,
} from './features/dashboard/dashboard-query.js';
export type { LocalCacheCoverage, RepositoryCoverage } from './features/dashboard/local-cache-coverage.js';
export type { SampleSummary as DashboardSummary } from './metrics/sample-summary.js';
export type {
  NotEnoughPeriods,
  Trend,
  TrendEnd,
  TrendFigure,
  TrendFit,
  TrendLayers,
  TrendPoint,
  TrendVerdict,
} from './metrics/trend.js';
export type { Distribution, DistributionBin } from './metrics/distribution.js';
export type { CalendarHeatmap, CalendarHeatmapCell } from './metrics/calendar-heatmap.js';
export type { WeeklyHeatmap, WeeklyHeatmapView } from './metrics/weekly-heatmap.js';
export type { CommentedPrs, CommentedPrsRow, CommentedPrsSummary } from './metrics/commented-prs-panel.js';
export type { ReviewTimeMap, ReviewTimeMapPoint, ReviewTimeMedians } from './metrics/review-time-map.js';
export { parseWorkSchedule } from './calendar/work-schedule.js';
export { overrideWorkSchedule } from './features/work-schedule/override-work-schedule.js';
export type { Weekday, WorkSchedule, WorkScheduleInput } from './calendar/work-schedule.js';
export { saveRangeToLocalCache } from './features/save-range/save-range.js';
export type { SaveOutcome, SaveRangePorts, SaveRangeRequest } from './features/save-range/save-range.js';
export { localCacheStatus } from './features/local-cache-storage/local-cache-status.js';
export type {
  LocalCacheStatus,
  LocalCacheStorage,
  LocalCacheSummary,
} from './features/local-cache-storage/local-cache-status.js';
export { clearLocalCache } from './features/local-cache-storage/clear-local-cache.js';
export type { ClearedLocalCache } from './features/local-cache-storage/clear-local-cache.js';
export { groupAvailability, groupOf, listGroups } from './metric-groups.js';
export type {
  GithubAccess,
  GroupAccess,
  GroupAvailability,
  GroupPorts,
  GroupReadRequest,
  GroupRepository,
  GroupResult,
  MetricGroup,
} from './metric-groups.js';
export { InMemoryGitHistorySource } from './source/in-memory-git-history-source.js';
export type {
  CommitActivity,
  GitHistorySource,
  GitProblem,
  GitRepository,
  GitRepositoryFinder,
} from './source/git-history-source.js';
export { queryGitMetric } from './features/lines-changed/git-metric-query.js';
export type {
  GitDashboard,
  GitDashboardMetric,
  GitDashboardRequest,
  GitDashboardRow,
} from './features/lines-changed/git-dashboard-query.js';
export type { GitHistoryPorts, GitMetricRequest } from './features/lines-changed/git-metric-query.js';
export { isRevertSubject } from './metrics/revert-rate.js';
export type { NoticePanel, NoticeTone, Panel } from './metrics/panel.js';
export type { ShallowNote } from './metrics/shallow-note.js';
export { BUILT_IN_AGENTS, InMemoryAgentListSetting, NO_AGENT_CHANGES } from './agent-list.js';
export type { AgentEntry, AgentListChanges, AgentListSetting } from './agent-list.js';
export type { AgentTally } from './metrics/agent-prs.js';
export type { ChartDimension, MetricChart } from './metrics/metric-chart.js';
export type { MetricPresentation, Preference } from './metrics/presentation.js';
export type { ViewKind } from './metrics/view-kind.js';
export { createSprintUseCases } from './use-cases/sprint-use-cases.js';
export type { SprintUseCasePorts, SprintUseCases } from './use-cases/sprint-use-cases.js';
export { createAgentListUseCases } from './use-cases/agent-list-use-cases.js';
export type { AgentListUseCasePorts, AgentListUseCases } from './use-cases/agent-list-use-cases.js';
export { createDashboardPortUseCases } from './use-cases/dashboard-port-use-cases.js';
export type { DashboardPortUseCasePorts, DashboardPortUseCases } from './use-cases/dashboard-port-use-cases.js';
export type { RepositoryLocator, RepositoryOption } from './repositories/repository-locator.js';
export { InMemoryRepositoryLocator } from './repositories/in-memory-repository-locator.js';
export type { Checkout, CheckoutFolder } from './repositories/in-memory-repository-locator.js';
export type { MigrationSources } from './use-cases/repository-selection.js';
export { createHistoryExportUseCases } from './use-cases/history-export-use-cases.js';
export type {
  HistoryExportRequest,
  HistoryExportUseCasePorts,
  HistoryExportUseCases,
} from './use-cases/history-export-use-cases.js';
export { createFetchedActivity } from './use-cases/fetched-activity.js';
export type { FetchedActivityPorts } from './use-cases/fetched-activity.js';
export { createMetricUseCases } from './use-cases/metric-use-cases.js';
export type { ExplainQuery, MetricQuery, MetricUseCasePorts, MetricUseCases } from './use-cases/metric-use-cases.js';
export { readStartingValues } from './use-cases/starting-values.js';
export type { StartingChoices, StartingValues } from './use-cases/starting-values.js';
export type { DashboardQuery, DashboardViewPorts } from './use-cases/dashboard-view.js';
export { createDashboardUseCases } from './use-cases/dashboard-use-cases.js';
export type {
  CountQuery,
  DashboardUseCasePorts,
  DashboardUseCases,
  GroupsQuery,
} from './use-cases/dashboard-use-cases.js';
export { createLocalCacheUseCases } from './use-cases/local-cache-use-cases.js';
export type { LocalCacheUseCasePorts, LocalCacheUseCases, RangeToSave } from './use-cases/local-cache-use-cases.js';
