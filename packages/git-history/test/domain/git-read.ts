import { InMemoryAgentListSetting, type AgentListChanges, type AgentListSetting } from '@fluxion/people';
import {
  InMemoryPublicHolidays,
  InMemorySprintSetting,
  type SprintSetting,
  type PublicHolidays,
  type GroupQuery,
  type WorkSchedule,
} from '@fluxion/insight';
import {
  createGitHistoryGroup,
  InMemoryGitHistorySource,
  type CommitActivity,
  type GitHistorySource,
  type GitRepository,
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

export interface PortOverrides {
  history?: GitHistorySource;
  repositories?: GitRepositoryFinder;
  agentList?: Pick<AgentListSetting, 'get'>;
  publicHolidays?: PublicHolidays;
  sprint?: SprintSetting;
  now?: () => Date;
}

export function historyOf(commitsByPath: Record<string, CommitActivity[]> = {}) {
  const history = new InMemoryGitHistorySource();
  Object.entries(commitsByPath).forEach(([path, commits]) => history.set(path, commits));
  return history;
}

export function finding(...repositories: GitRepository[]) {
  const locator = new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, () => repositories);
  return Object.assign(locator, { find: () => Promise.resolve(repositories) });
}

function defaultPorts() {
  return {
    history: historyOf(),
    repositories: finding(repository),
    agentList: new InMemoryAgentListSetting(),
    publicHolidays: new InMemoryPublicHolidays(),
    sprint: new InMemorySprintSetting(),
    now: () => NOW,
  };
}

function portsFrom(overrides: PortOverrides) {
  const merged = { ...defaultPorts(), ...overrides };
  return { ...merged, gitHistory: merged.history };
}

type Defaults = ReturnType<typeof defaultPorts> & { gitHistory: GitHistorySource };

export function ports<O extends PortOverrides = Record<never, never>>(
  overrides?: O & Record<Exclude<keyof O, keyof PortOverrides>, never>,
): Omit<Defaults, keyof O> & O {
  return portsFrom(overrides ?? {}) as unknown as Omit<Defaults, keyof O> & O;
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
  gitPorts: PortOverrides,
  request: GroupQuery,
  now: Date,
): Promise<GitDashboard> {
  const passed = portsFrom(gitPorts);
  const locator = new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, () => []);
  const group = createGitHistoryGroup({
    ...passed,
    repositories: Object.assign(locator, {
      resolve: (path: string) => path,
      locate: () => passed.repositories.find(),
    }),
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
