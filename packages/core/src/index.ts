export {
  DataError,
  UsageError,
  PERIODS,
  NoSprintError,
  isValidSprint,
  ReversedRangeError,
  InMemorySprintSetting,
  parseWorkSchedule,
  createSprintUseCases,
} from '@fluxion/insight';
export type {
  DateRange,
  InstantRange,
  Period,
  QueryPeriod,
  ShownSprint,
  Sprint,
  SprintSetting,
  Weekday,
  WorkSchedule,
  WorkScheduleInput,
  SprintUseCasePorts,
  SprintUseCases,
} from '@fluxion/insight';
export { LOW_SAMPLE_THRESHOLD, isLowSample } from '@fluxion/insight';
export type {
  FormerHost,
  FormerRepository,
  Migration,
  MigrationFacts,
  MigrationPanel,
  ReadDates,
} from './repositories/migration.js';
export type { ExportReader, ExportSlot, ExportStore, RepositoryExport } from './repositories/export-store.js';
export { locationName, parseLocationName, sameText } from './repositories/location.js';
export { checkMigrations, InvalidMigrationError } from './repositories/check-migrations.js';
export type { MigrationBreach } from './repositories/check-migrations.js';
export { InMemoryExportStore } from './repositories/in-memory-export-store.js';
export type { ExportOutcome } from './features/export-history/export-history.js';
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
export type { ReadWindow } from './calendar/date-range.js';
export { MixedHostsError } from './repositories/hosts.js';
export { StaleExportError } from './repositories/exported-history.js';
export type { StaleExport } from './repositories/exported-history.js';
export type { MetricRequest } from './features/query-metric/query-metric.js';
export type { MetricResult, MetricRow } from '@fluxion/insight';
export type { PullRequestMetricResult, PullRequestMetricRow } from './metrics/pull-request-result.js';
export type { PullRequestMetricPanel } from './metrics/metric-panels.js';
export { OptionNotAcceptedError } from '@fluxion/insight';
export { checkOptionValues, metricOptionsFrom } from './metrics/metric-option.js';
export type { DeclaredMetricOption, MetricOption, MetricOptionName, MetricOptions } from './metrics/metric-option.js';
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
export type { DamagedEntries, DamagedEntriesPanel } from './caching/damaged-entries.js';
export {
  ANY_FREE_PORT,
  BUILT_IN_PORT,
  InMemoryDefaultPortSetting,
  MAX_PORT,
  MIN_DEFAULT_PORT,
  IN_MEMORY_WORK_FOLDER,
  isValidDefaultPort,
  createDashboardPortUseCases,
} from '@fluxion/workspace';
export type {
  CheckoutFolder,
  DashboardPortUseCasePorts,
  DashboardPortUseCases,
  DefaultPort,
  DefaultPortSetting,
  RepositoryLocator,
  RepositoryOption,
  ShownDefaultPort,
} from '@fluxion/workspace';
export { autoSaving, InMemoryAutoSaveSetting, withoutSaving } from './caching/auto-save.js';
export type { AutoSaveSetting, LocalMonths } from './caching/auto-save.js';
export { CachingPullRequestSource, IN_PROGRESS_TTL_MINUTES } from './caching/caching-pull-request-source.js';
export { displayName, repositoryKey } from './source/pull-request-source.js';
export type { Explanation, PullRequestFacts } from './features/explain/explain-pull-request.js';
export type { FirstResponse } from './metrics/review-time.js';
export type { PullRequestCount } from './features/count/count-query.js';
export type { DashboardProgress, ProgressListener } from '@fluxion/insight';
export type { Dashboard } from './features/dashboard/dashboard-query.js';
export type {
  GroupMetric as DashboardMetric,
  GroupRow as DashboardRow,
  GroupSummary as DashboardSummary,
} from '@fluxion/insight';
export type {
  NotEnoughPeriods,
  Trend,
  TrendEnd,
  TrendFigure,
  TrendFit,
  TrendLayers,
  TrendPoint,
  TrendVerdict,
} from '@fluxion/insight';
export type { Distribution, DistributionBin } from './metrics/distribution.js';
export type { DurationSummary, ReviewTimeBySize, SizeBin } from './metrics/review-time-by-size.js';
export type { CalendarHeatmap, CalendarHeatmapCell } from './metrics/calendar-heatmap.js';
export type { WeeklyHeatmap, WeeklyHeatmapView } from './metrics/weekly-heatmap.js';
export type { SharePanel, SharePanelRow, SharePanelSummary } from '@fluxion/insight';
export type { ReviewTimeMap, ReviewTimeMapPoint, ReviewTimeMedians } from './metrics/review-time-map.js';
export type { SaveOutcome } from './features/save-range/save-range.js';
export type {
  LocalCacheStatus,
  LocalCacheStorage,
  LocalCacheSummary,
} from './features/local-cache-storage/local-cache-status.js';
export type { ClearedLocalCache } from './features/local-cache-storage/clear-local-cache.js';
export type {
  GroupAvailability,
  GroupListing,
  GroupQuery,
  LoadingMessage,
  MetricGroup,
  Repository,
} from '@fluxion/insight';
export type { GroupResult } from '@fluxion/insight';
export type {
  LocalCacheCoverage,
  LocalCachePanel,
  RepositoryCoverage,
} from './features/dashboard/local-cache-coverage.js';
export type { PullRequestPanel } from './features/dashboard/dashboard-query.js';
export { InMemoryGitHistorySource } from './source/in-memory-git-history-source.js';
export type {
  CommitActivity,
  GitHistorySource,
  GitProblem,
  GitRepository,
  GitRepositoryFinder,
} from './source/git-history-source.js';
export type {
  GitDashboard,
  GitDashboardMetric,
  GitDashboardRow,
} from './features/lines-changed/git-dashboard-query.js';
export { isRevertSubject } from './metrics/revert-rate.js';
export type { NoticePanel, NoticeTone, Panel } from '@fluxion/insight';
export type { ShallowNote } from './metrics/shallow-note.js';
export { BUILT_IN_AGENTS, InMemoryAgentListSetting, NO_AGENT_CHANGES } from './agent-list.js';
export type { AgentEntry, AgentListChanges, AgentListSetting } from './agent-list.js';
export type { AgentTally } from './metrics/agent-tally.js';
export type { ChartDimension, MetricChart } from '@fluxion/insight';
export type { MetricPresentation, Preference } from '@fluxion/insight';
export type { ViewKind } from '@fluxion/insight';
export type { DrawnView } from './metrics/view-kind.js';
export type { GitMetricResult, GitMetricRow } from './metrics/git-result.js';
export { createAgentListUseCases } from './use-cases/agent-list-use-cases.js';
export type { AgentListUseCasePorts, AgentListUseCases } from './use-cases/agent-list-use-cases.js';
export type { RepositoryIdentifier } from './source/repository-identifier.js';
export { InMemoryCheckouts } from './repositories/in-memory-checkouts.js';
export type { Checkout } from './repositories/in-memory-checkouts.js';
export type { MigrationSources } from './use-cases/repository-selection.js';
export { createHistoryExportUseCases } from './use-cases/history-export-use-cases.js';
export type {
  HistoryExportRequest,
  HistoryExportUseCasePorts,
  HistoryExportUseCases,
} from './use-cases/history-export-use-cases.js';
export { createFetchedActivity } from './use-cases/fetched-activity.js';
export type { FetchedActivityPorts } from './use-cases/fetched-activity.js';
export { createPullRequestMetricUseCases } from './use-cases/pull-request-metric-use-cases.js';
export type {
  ExplainQuery,
  PullRequestMetricUseCasePorts,
  PullRequestMetricUseCases,
} from './use-cases/pull-request-metric-use-cases.js';
export { createGitHistoryMetricUseCases } from './use-cases/git-history-metric-use-cases.js';
export type { GitHistoryMetricUseCasePorts } from './use-cases/git-history-metric-use-cases.js';
export type { CommandMetricResult, MetricQueries, MetricQuery } from './use-cases/metric-query.js';
export type { StartingChoices } from './use-cases/starting-values.js';
export { readStartingValues } from './use-cases/pull-request-starting-values.js';
export type { StartingValues } from './use-cases/pull-request-starting-values.js';
export type { DashboardQuery } from '@fluxion/insight';
export type { PullRequestViewPorts } from './use-cases/pull-request-view.js';
export { createPullRequestGroup } from './use-cases/pull-request-group.js';
export type {
  CountQuery,
  GithubAccess,
  PullRequestGroup,
  PullRequestGroupPorts,
} from './use-cases/pull-request-group.js';
export { createGitHistoryGroup } from './use-cases/git-history-group.js';
export type { GitHistoryGroupPorts } from './use-cases/git-history-group.js';
export { createDashboardUseCases } from '@fluxion/insight';
export type { DashboardUseCasePorts, DashboardUseCases, GroupsQuery } from '@fluxion/insight';
export { createLocalCacheUseCases } from './use-cases/local-cache-use-cases.js';
export type { LocalCacheUseCasePorts, LocalCacheUseCases, RangeToSave } from './use-cases/local-cache-use-cases.js';
