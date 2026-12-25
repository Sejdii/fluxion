import {
  type AgentListSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  type CommitActivity,
  type GitHistorySource,
  type GitRepositoryFinder,
  type GitDashboard,
  type WorkSchedule,
} from '../../../src/index.js';
import { groupOf } from '../../../src/metric-groups.js';
import type { GroupReadRequest } from '../../../src/metric-groups.js';

export const NOW = new Date('2026-05-20T10:00:00Z');
export const repository = { path: '/work/app', name: 'acme/app' };
export const other = { path: '/work/lib', name: 'acme/lib' };

export function commit(committedAt: string, additions: number, deletions: number, isRevert = false): CommitActivity {
  return { committedAt, additions, deletions, isRevert, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

export function ports(commitsByPath: Record<string, CommitActivity[]>, repositories = [repository]) {
  const history = new InMemoryGitHistorySource();
  Object.entries(commitsByPath).forEach(([path, commits]) => history.set(path, commits));
  return { history, repositories: { find: () => Promise.resolve(repositories) } };
}

export function queryGitDashboard(
  gitPorts: { history: GitHistorySource; repositories: GitRepositoryFinder; agentList?: AgentListSetting },
  request: GroupReadRequest,
  now: Date,
  pullRequests = new InMemoryPullRequestSource(),
): Promise<GitDashboard> {
  const read = groupOf('git')?.read;
  if (!read) throw new Error('The git group is not registered');
  return read(request, {
    pullRequests,
    repositories: { find: () => Promise.resolve([]) },
    migrations: [],
    exports: new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    gitHistory: gitPorts.history,
    gitRepositories: gitPorts.repositories,
    ...(gitPorts.agentList ? { agentList: gitPorts.agentList } : {}),
    now: () => now,
  }) as Promise<GitDashboard>;
}

export type Part = 'changed' | 'added' | 'deleted';

export function metricOf(dashboard: GitDashboard, part: Part, perDay = false) {
  const id = `lines${part[0]?.toUpperCase()}${part.slice(1)}${perDay ? 'PerDay' : ''}`;
  return metricById(dashboard, id);
}

export const EARLIER = commit('2025-01-01T10:00:00Z', 1, 1);

export const WEEKDAYS: WorkSchedule = {
  days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  start: '09:00',
  end: '17:00',
  timeZone: 'UTC',
};

export function metricById(dashboard: GitDashboard, id: string) {
  const metric = dashboard.metrics.find((candidate) => candidate.id === id);
  if (!metric) throw new Error(`No metric ${id}`);
  return metric;
}
