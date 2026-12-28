export { displayName, repositoryKey } from '#src/domain/source/pull-request-source.ts';
export { Account, deletedAccount } from '#src/domain/source/actor.ts';
export type { Actor } from '#src/domain/source/actor.ts';
export type {
  CommitAuthor,
  DamagedEntryReport,
  DraftEvent,
  FetchedPullRequest,
  MonthListener,
  PullRequestActivity,
  PullRequestRecord,
  PullRequestSource,
  ReadOptions,
  RepositoryFinder,
  RepositoryRef,
  ReviewActivity,
  ReviewSubmission,
  NotMergedPullRequest,
} from '#src/domain/source/pull-request-source.ts';
export {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
} from '#src/domain/source/in-memory-pull-request-source.ts';
export type { RepositoryIdentifier } from '#src/domain/source/repository-identifier.ts';
export type { ReadWindow } from '#src/domain/calendar/date-range.ts';
export type {
  FormerHost,
  FormerRepository,
  LocationRead,
  Migration,
  MigrationFacts,
  MigrationPanel,
  ReadDates,
} from '#src/domain/repositories/migration.ts';
export type { ExportReader, ExportSlot, ExportStore, RepositoryExport } from '#src/domain/repositories/export-store.ts';
export { InMemoryExportStore } from '#src/domain/repositories/in-memory-export-store.ts';
export { locationName, parseLocationName, sameText } from '#src/domain/repositories/location.ts';
export { checkMigrations, InvalidMigrationError } from '#src/domain/repositories/check-migrations.ts';
export type { MigrationBreach } from '#src/domain/repositories/check-migrations.ts';
export { MixedHostsError } from '#src/domain/repositories/hosts.ts';
export { StaleExportError } from '#src/domain/repositories/exported-history.ts';
export type { StaleExport } from '#src/domain/repositories/exported-history.ts';
export { InMemoryCheckouts } from '#src/domain/repositories/in-memory-checkouts.ts';
export type { Checkout } from '#src/domain/repositories/in-memory-checkouts.ts';
export type { ExportOutcome } from '#src/domain/export-history/export-history.ts';
export type { MigrationSources } from '#src/domain/repository-selection.ts';
export { createHistoryExportUseCases } from '#src/domain/history-export-use-cases.ts';
export type {
  HistoryExportRequest,
  HistoryExportUseCasePorts,
  HistoryExportUseCases,
} from '#src/domain/history-export-use-cases.ts';
export { InMemoryCache } from '#src/domain/local-cache/cache.ts';
export type { Cache } from '#src/domain/local-cache/cache.ts';
export {
  DAMAGED_ENTRY,
  InMemoryLocalCache,
  MISSING_ENTRY,
  OUTDATED_ENTRY,
  usageByRepository,
} from '#src/domain/local-cache/local-cache.ts';
export type {
  CachedMonth,
  LocalCache,
  LocalCacheReader,
  LocalEntry,
  MonthUsage,
  RepositoryUsage,
  WriteOptions,
} from '#src/domain/local-cache/local-cache.ts';
export { damagedEntriesWarning, DamagedEntryLog } from '#src/domain/local-cache/damaged-entries.ts';
export type { DamagedEntries, DamagedEntriesPanel } from '#src/domain/local-cache/damaged-entries.ts';
export { autoSaving, InMemoryAutoSaveSetting, withoutSaving } from '#src/domain/local-cache/auto-save.ts';
export type { AutoSaveSetting, LocalMonths } from '#src/domain/local-cache/auto-save.ts';
export {
  CachingPullRequestSource,
  IN_PROGRESS_TTL_MINUTES,
} from '#src/domain/local-cache/caching-pull-request-source.ts';
export { queryLocalCacheCoverage } from '#src/domain/local-cache/local-cache-coverage.ts';
export type {
  LocalCacheCoverage,
  LocalCachePanel,
  RepositoryCoverage,
} from '#src/domain/local-cache/local-cache-coverage.ts';
export type {
  LocalCacheStatus,
  LocalCacheStorage,
  LocalCacheSummary,
} from '#src/domain/local-cache/local-cache-status.ts';
export type { ClearedLocalCache } from '#src/domain/local-cache/clear-local-cache.ts';
export type { SaveOutcome } from '#src/domain/local-cache/save-range.ts';
export { createFetchedActivity } from '#src/domain/fetched-activity.ts';
export type { FetchedActivityPorts } from '#src/domain/fetched-activity.ts';
export { createLocalCacheUseCases } from '#src/domain/local-cache-use-cases.ts';
export type { LocalCacheUseCasePorts, LocalCacheUseCases, RangeToSave } from '#src/domain/local-cache-use-cases.ts';
export { readStartingValues } from '#src/domain/starting-values.ts';
export type { StartingChoices, StartingValues } from '#src/domain/starting-values.ts';
export type { MetricRequest } from '#src/domain/features/query-metric/query-metric.ts';
export type { PullRequestMetricResult, PullRequestMetricRow } from '#src/domain/metrics/pull-request-result.ts';
export type { PullRequestMetricPanel } from '#src/domain/metrics/metric-panels.ts';
export type {
  DeclaredMetricOption,
  MetricOption,
  MetricOptionName,
  MetricOptions,
} from '#src/domain/metrics/metric-option.ts';
export {
  isInWorkingTime,
  listFamilies,
  listMetricOptions,
  listMetrics,
  listMetricsOf,
} from '#src/domain/metrics/registry.ts';
export type { MetricValue } from '#src/domain/metrics/registry.ts';
export type { Explanation, PullRequestFacts } from '#src/domain/features/explain/explain-pull-request.ts';
export type { FirstResponse } from '#src/domain/metrics/review-time.ts';
export type { PullRequestCount } from '#src/domain/features/count/count-query.ts';
export type { Dashboard } from '#src/domain/features/dashboard/dashboard-query.ts';
export type { Distribution, DistributionBin } from '#src/domain/metrics/distribution.ts';
export type { DurationSummary } from '#src/domain/metrics/duration-summary.ts';
export type { ReviewTimeBySize, SizeBin } from '#src/domain/metrics/review-time-by-size.ts';
export type { WeekdayBreakdown, WeekdayDurations } from '#src/domain/metrics/weekday-breakdown.ts';
export type { CalendarHeatmap, CalendarHeatmapCell } from '#src/domain/metrics/calendar-heatmap.ts';
export type { WeeklyHeatmap, WeeklyHeatmapView } from '#src/domain/metrics/weekly-heatmap.ts';
export type { ReviewTimeMap, ReviewTimeMapPoint, ReviewTimeMedians } from '#src/domain/metrics/review-time-map.ts';
export type { PullRequestPanel } from '#src/domain/features/dashboard/dashboard-query.ts';
export type { AgentTally } from '#src/domain/metrics/agent-tally.ts';
export type { AgentShareView } from '#src/domain/metrics/view-kind.ts';
export { createPullRequestMetricUseCases } from '#src/domain/pull-request-metric-use-cases.ts';
export type {
  ExplainQuery,
  PullRequestMetricUseCasePorts,
  PullRequestMetricUseCases,
} from '#src/domain/pull-request-metric-use-cases.ts';
export type { MetricQueries, MetricQuery } from '#src/domain/metric-query.ts';
export { createPullRequestGroup } from '#src/domain/pull-request-group.ts';
export type {
  CountQuery,
  GithubAccess,
  PullRequestGroup,
  PullRequestGroupPorts,
} from '#src/domain/pull-request-group.ts';
