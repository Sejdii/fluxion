import { queryDashboard } from './features/dashboard/dashboard-query.js';
import type { ProgressListener } from './features/dashboard/dashboard-progress.js';
import { queryGitDashboard } from './features/lines-changed/git-dashboard-query.js';
import type { LocalCacheReader } from './caching/local-cache.js';
import type { AgentListSetting } from './agent-list.js';
import type { ExportReader } from './repositories/export-store.js';
import type { Migration } from './repositories/migration.js';
import type { GitHistorySource, GitRepositoryFinder } from './source/git-history-source.js';
import type { PullRequestSource, RepositoryFinder } from './source/pull-request-source.js';
import type { WorkSchedule } from './calendar/work-schedule.js';
import type { Sprint } from './calendar/sprint.js';
import type { GroupResult } from './group-result.js';
import { gitProblemText } from './metrics/lines-changed.js';
import { declares, type MetricOptions } from './metrics/metric-option.js';
import type { MetricInfo } from './metrics/metric-info.js';
import { chartCountOf, infosOf } from './metrics/registry.js';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface GroupRepository {
  path: string;
  name: string;
  host?: string;
}

export interface GroupReadRequest {
  period: string;
  fitPeriod?: boolean | undefined;
  since?: string | undefined;
  until?: string | undefined;
  workSchedule?: WorkSchedule | undefined;
  sprint?: Sprint | undefined;
  options?: MetricOptions | undefined;
}

export interface GroupPorts {
  pullRequests: PullRequestSource;
  repositories: RepositoryFinder;
  migrations: Migration[];
  exports: ExportReader;
  localCache: LocalCacheReader;
  agentList?: Pick<AgentListSetting, 'get'>;
  gitHistory: GitHistorySource;
  gitRepositories: GitRepositoryFinder;
  now(): Date;
}

export type LoadingMessage = string | { counted: string; uncounted: string };

export interface MetricGroup {
  id: string;
  label: string;
  description: string;
  noun: string;
  loadingMessages(): LoadingMessage[];
  metrics(): MetricInfo[];
  chartCount(): number;
  read(request: GroupReadRequest, ports: GroupPorts, onProgress?: ProgressListener): Promise<GroupResult>;
  unavailableReason(repository: GroupRepository, access: GroupAccess): Promise<string | null>;
}

export interface GroupAccess {
  github: () => Promise<GithubAccess>;
  git: Pick<GitHistorySource, 'problemWith'>;
}

export interface GroupAvailability {
  id: string;
  label: string;
  description: string;
  noun: string;
  loadingMessages: LoadingMessage[];
  includeAgents: boolean;
  chartCount: number;
  available: boolean;
  reason?: string;
}

async function pullRequestsUnavailableReason(
  { name, host }: GroupRepository,
  { github }: GroupAccess,
): Promise<string | null> {
  if (!host) return `${name} has no remote, so its pull requests cannot be read`;
  const access = await github();
  if (access.state === 'missing')
    return `${name} needs the gh CLI, which was not found. Install it from https://cli.github.com`;
  if (access.state === 'loggedOut') return `${name} needs gh to be logged in. Run \`gh auth login\``;
  if (!access.hosts.some((known) => known.toLowerCase() === host.toLowerCase()))
    return `${name} has its remote on ${host}, which gh is not logged in to or which is not GitHub`;
  return null;
}

async function gitHistoryUnavailableReason(
  { path, name }: GroupRepository,
  { git }: GroupAccess,
): Promise<string | null> {
  const problem = await git.problemWith(path);
  return problem ? gitProblemText(name, problem) : null;
}

const groups: readonly MetricGroup[] = [
  {
    id: 'pr',
    label: 'Pull requests',
    description: 'Review waiting time, total review time and merged pull requests, read from GitHub through gh.',
    noun: 'merged PRs',
    loadingMessages: () => [
      `Loading all ${chartCountOf('pr')} metrics…`,
      { counted: 'Fetching {count} merged pull requests…', uncounted: 'Fetching pull requests…' },
      'Computing medians…',
      'Building charts…',
    ],
    metrics: () => infosOf('pr'),
    chartCount: () => chartCountOf('pr'),
    unavailableReason: pullRequestsUnavailableReason,
    read: (request, ports, onProgress) =>
      queryDashboard(
        {
          pullRequests: ports.pullRequests,
          repositories: ports.repositories,
          migrations: ports.migrations,
          exports: ports.exports,
          localCache: ports.localCache,
          ...(ports.agentList ? { agentList: ports.agentList } : {}),
        },
        { family: 'pr', ...request },
        ports.now(),
        onProgress,
      ),
  },
  {
    id: 'git',
    label: 'Git history',
    description: 'Lines changed and commits on the default branch, read from local git history without gh.',
    noun: 'commits',
    loadingMessages: () => ['Reading git history…', 'Adding up lines…', 'Building charts…'],
    metrics: () => infosOf('git'),
    chartCount: () => chartCountOf('git'),
    unavailableReason: gitHistoryUnavailableReason,
    read: (request, ports) =>
      queryGitDashboard(
        { history: ports.gitHistory, repositories: ports.gitRepositories, agentList: ports.agentList },
        request,
        ports.now(),
      ),
  },
];

export function registeredGroups(): readonly MetricGroup[] {
  return groups;
}

export function groupOf(id: string): MetricGroup | undefined {
  return groups.find((group) => group.id === id);
}

async function reasonsOf(
  group: MetricGroup,
  repositories: readonly GroupRepository[],
  access: GroupAccess,
): Promise<string | null> {
  const reasons = await Promise.all(repositories.map((repository) => group.unavailableReason(repository, access)));
  const named = reasons.filter((reason): reason is string => reason !== null);
  return named.length > 0 ? named.join('; ') : null;
}

function factsOf(group: MetricGroup): Omit<GroupAvailability, 'available' | 'reason'> {
  const { id, label, description, noun } = group;
  return {
    id,
    label,
    description,
    noun,
    loadingMessages: group.loadingMessages(),
    includeAgents: group.metrics().some((metric) => declares(metric, 'includeAgents')),
    chartCount: group.chartCount(),
  };
}

export async function groupAvailability(
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
  git: GroupAccess['git'],
): Promise<GroupAvailability[]> {
  const access = { github, git };
  return Promise.all(
    groups.map(async (group) => {
      const listed = factsOf(group);
      const reason = await reasonsOf(group, repositories, access);
      return reason ? { ...listed, available: false, reason } : { ...listed, available: true };
    }),
  );
}
