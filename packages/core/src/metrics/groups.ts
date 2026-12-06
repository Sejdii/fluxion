import { definitionsOf, type MetricDefinition } from './registry.js';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface GroupRepository {
  name: string;
  host?: string;
}

export interface MetricGroup {
  id: string;
  label: string;
  metrics(): MetricDefinition[];
  unavailableReason(repository: GroupRepository, github: () => Promise<GithubAccess>): Promise<string | null>;
}

export interface GroupAvailability {
  id: string;
  label: string;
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
    metrics: () => definitionsOf('pr'),
    unavailableReason: pullRequestsUnavailableReason,
  },
];

export function listGroups(): readonly MetricGroup[] {
  return groups;
}

async function firstReason(
  group: MetricGroup,
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
): Promise<string | null> {
  for (const repository of repositories) {
    const reason = await group.unavailableReason(repository, github);
    if (reason) return reason;
  }
  return null;
}

export async function groupAvailability(
  repositories: readonly GroupRepository[],
  github: () => Promise<GithubAccess>,
): Promise<GroupAvailability[]> {
  return Promise.all(
    groups.map(async (group) => {
      const { id, label } = group;
      const reason = await firstReason(group, repositories, github);
      return reason ? { id, label, available: false, reason } : { id, label, available: true };
    }),
  );
}
