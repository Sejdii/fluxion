import { groupAvailability as availabilityOf } from '../../src/metric-groups.js';
import {
  createGitHistoryGroup,
  createPullRequestGroup,
  type GithubAccess,
  type InMemoryGitHistorySource,
  type Repository,
} from '../../src/index.js';
import { world } from '../use-cases/dashboard-world.js';

export function groupsOver(githubAccess: () => Promise<GithubAccess>, gitHistory: InMemoryGitHistorySource) {
  const { ports } = world();
  const repositories = Object.assign(ports.repositories, { resolve: (path: string) => path });
  const over = { ...ports, repositories, githubAccess, gitHistory };
  return [createPullRequestGroup(over), createGitHistoryGroup(over)];
}

export function groupAvailability(
  repositories: Repository[],
  githubAccess: () => Promise<GithubAccess>,
  gitHistory: InMemoryGitHistorySource,
) {
  return availabilityOf(groupsOver(githubAccess, gitHistory), repositories);
}
