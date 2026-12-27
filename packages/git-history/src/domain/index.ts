export { InMemoryGitHistorySource } from './in-memory-git-history-source.js';
export type {
  CommitActivity,
  GitHistorySource,
  GitProblem,
  GitRepository,
  GitRepositoryFinder,
} from './git-history-source.js';
export { createGitHistoryGroup } from './git-history-group.js';
export type { GitHistoryGroupPorts } from './git-history-group.js';
export { createGitHistoryMetricUseCases } from './git-history-metric-use-cases.js';
export type {
  GitHistoryMetricQuery,
  GitHistoryMetricUseCasePorts,
  GitHistoryMetricUseCases,
} from './git-history-metric-use-cases.js';
export { listGitHistoryMetricOptions, listGitHistoryMetrics } from './git-catalogue.js';
export { isRevertSubject } from './metrics/revert-rate.js';
export type { GitDashboard, GitDashboardMetric, GitDashboardRow } from './git-dashboard-query.js';
export type { GitMetricResult, GitMetricRow } from './metrics/git-result.js';
export type { ShallowNote } from './metrics/shallow-note.js';
export type { CommitShareView } from './metrics/view-kind.js';
