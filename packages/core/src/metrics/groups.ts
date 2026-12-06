import type { GitHistorySource } from '../source/git-history-source.js';
import { gitProblemText } from './lines-changed.js';
import type { MetricInfo } from './metric-info.js';
import { infosOf } from './registry.js';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface GroupRepository {
  path: string;
  name: string;
  host?: string;
}

export interface MetricGroup {
  id: string;
  label: string;
  description: string;
  metrics(): MetricInfo[];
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
    metrics: () => infosOf('pr'),
    unavailableReason: pullRequestsUnavailableReason,
  },
  {
    id: 'git',
    label: 'Git history',
    description: 'Lines changed on the default branch, read from local git history without gh.',
    metrics: () => infosOf('git'),
    unavailableReason: gitHistoryUnavailableReason,
  },
];

export function listGroups(): readonly MetricGroup[] {
  return groups;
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

export async function groupAvailability(
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
  git: GroupAccess['git'],
): Promise<GroupAvailability[]> {
  const access = { github, git };
  return Promise.all(
    groups.map(async (group) => {
      const { id, label, description } = group;
      const reason = await reasonsOf(group, repositories, access);
      return reason
        ? { id, label, description, available: false, reason }
        : { id, label, description, available: true };
    }),
  );
}
