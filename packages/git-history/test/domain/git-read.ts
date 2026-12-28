import { InMemoryAgentListSetting, type AgentListChanges, type AgentListSetting } from '@fluxion/people';
import {
  InMemoryPublicHolidays,
  InMemorySprintSetting,
  type PublicHolidays,
  type GroupQuery,
  type WorkSchedule,
} from '@fluxion/insight';
import {
  createGitHistoryGroup,
  InMemoryGitHistorySource,
  type CommitActivity,
  type GitHistorySource,
  type GitRepositoryFinder,
  type GitDashboard,
} from '#src/domain/index.ts';
import { IN_MEMORY_WORK_FOLDER, InMemoryRepositoryLocator } from '@fluxion/workspace';

export const NOW = new Date('2026-05-20T10:00:00Z');
export const repository = { path: '/work/app', name: 'acme/app' };
export const other = { path: '/work/lib', name: 'acme/lib' };

export function commit(committedAt: string, additions: number, deletions: number, isRevert = false): CommitActivity {
  return { committedAt, additions, deletions, isRevert, authorEmail: 'ann@acme.dev', coAuthorEmails: [] };
}

export function ports(commitsByPath: Record<string, CommitActivity[]> = {}, repositories = [repository]) {
  const history = new InMemoryGitHistorySource();
  Object.entries(commitsByPath).forEach(([path, commits]) => history.set(path, commits));
  const find = () => Promise.resolve(repositories);
  return {
    history,
    gitHistory: history,
    repositories: Object.assign(new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, () => repositories), { find }),
    agentList: new InMemoryAgentListSetting(),
    publicHolidays: new InMemoryPublicHolidays(),
    sprint: new InMemorySprintSetting(),
    now: () => NOW,
  };
}

export function holidaysOf(holidays: ConstructorParameters<typeof InMemoryPublicHolidays>[0]) {
  return new InMemoryPublicHolidays(holidays);
}

export function agentListOf(changes?: AgentListChanges) {
  return new InMemoryAgentListSetting(changes);
}

export function sprintOf(sprint: ConstructorParameters<typeof InMemorySprintSetting>[0]) {
  return new InMemorySprintSetting(sprint);
}

export async function queryGitDashboard(
  gitPorts: {
    history: GitHistorySource;
    repositories: GitRepositoryFinder;
    agentList?: AgentListSetting;
    publicHolidays?: PublicHolidays;
  },
  request: GroupQuery,
  now: Date,
): Promise<GitDashboard> {
  const defaults = ports();
  const group = createGitHistoryGroup({
    ...defaults,
    ...gitPorts,
    gitHistory: gitPorts.history,
    repositories: Object.assign(defaults.repositories, {
      resolve: (path: string) => path,
      locate: () => gitPorts.repositories.find(),
    }),
    agentList: gitPorts.agentList ?? defaults.agentList,
    publicHolidays: gitPorts.publicHolidays ?? defaults.publicHolidays,
    now: () => now,
  });
  return (await group.read(request)) as GitDashboard;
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
