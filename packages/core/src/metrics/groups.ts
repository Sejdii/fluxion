import { definitionsOf, type MetricDefinition } from './registry.js';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface GroupRepository {
  name: string;
  host?: string;
}

export interface MetricGroup {
  id: string;
  label: string;
  description: string;
  metrics(): MetricDefinition[];
  unavailableReason(repository: GroupRepository, github: () => Promise<GithubAccess>): Promise<string | null>;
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
  github: () => Promise<GithubAccess>,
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

const groups: readonly MetricGroup[] = [
  {
    id: 'pr',
    label: 'Pull requests',
    description: 'Review waiting time, total review time and merged pull requests, read from GitHub through gh.',
    metrics: () => definitionsOf('pr'),
    unavailableReason: pullRequestsUnavailableReason,
  },
];

export function listGroups(): readonly MetricGroup[] {
  return groups;
}

async function reasonsOf(
  group: MetricGroup,
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
): Promise<string | null> {
  const reasons = await Promise.all(repositories.map((repository) => group.unavailableReason(repository, github)));
  const named = reasons.filter((reason): reason is string => reason !== null);
  return named.length > 0 ? named.join('; ') : null;
}

export async function groupAvailability(
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
): Promise<GroupAvailability[]> {
  return Promise.all(
    groups.map(async (group) => {
      const { id, label, description } = group;
      const reason = await reasonsOf(group, repositories, github);
      return reason
        ? { id, label, description, available: false, reason }
        : { id, label, description, available: true };
    }),
  );
}
