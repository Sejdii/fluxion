export { InMemoryGitHistorySource } from '#src/domain/in-memory-git-history-source.ts';
export type {
  CommitActivity,
  GitHistorySource,
  GitProblem,
  GitRepository,
  GitRepositoryFinder,
  LineDelta,
} from '#src/domain/git-history-source.ts';
export { createGitHistoryGroup } from '#src/domain/git-history-group.ts';
export type { GitHistoryGroupPorts } from '#src/domain/git-history-group.ts';
export { createGitHistoryMetricUseCases } from '#src/domain/git-history-metric-use-cases.ts';
export type {
  GitHistoryMetricQuery,
  GitHistoryMetricUseCasePorts,
  GitHistoryMetricUseCases,
} from '#src/domain/git-history-metric-use-cases.ts';
export { isSizeMetric, listGitHistoryMetricOptions, listGitHistoryMetrics } from '#src/domain/git-catalogue.ts';
export { isRevertSubject } from '#src/domain/metrics/revert-rate.ts';
export type { GitDashboard, GitDashboardMetric, GitDashboardRow } from '#src/domain/git-dashboard-query.ts';
export type { GitMetricResult, GitMetricRow } from '#src/domain/metrics/git-result.ts';
export type { GitMetricPanel } from '#src/domain/metrics/metric-panels.ts';
export type { WeekdayRates, WeekdayRate } from '#src/domain/metrics/weekday-rates.ts';
export type { ShallowNote } from '#src/domain/metrics/shallow-note.ts';
export type { CommitShareView, SizeView } from '#src/domain/metrics/view-kind.ts';
