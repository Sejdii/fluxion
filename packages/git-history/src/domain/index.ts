export { InMemoryGitHistorySource } from './in-memory-git-history-source.ts';
export type {
  CommitActivity,
  GitHistorySource,
  GitProblem,
  GitRepository,
  GitRepositoryFinder,
  LineDelta,
} from './git-history-source.ts';
export { createGitHistoryGroup } from './git-history-group.ts';
export type { GitHistoryGroupPorts } from './git-history-group.ts';
export { createGitHistoryMetricUseCases } from './git-history-metric-use-cases.ts';
export type {
  GitHistoryMetricQuery,
  GitHistoryMetricUseCasePorts,
  GitHistoryMetricUseCases,
} from './git-history-metric-use-cases.ts';
export { listGitHistoryMetricOptions, listGitHistoryMetrics } from './git-catalogue.ts';
export { isRevertSubject } from './metrics/revert-rate.ts';
export type { GitDashboard, GitDashboardMetric, GitDashboardRow } from './git-dashboard-query.ts';
export type { GitMetricResult, GitMetricRow } from './metrics/git-result.ts';
export type { ShallowNote } from './metrics/shallow-note.ts';
export type { CommitShareView } from './metrics/view-kind.ts';
