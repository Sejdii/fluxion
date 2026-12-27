import {
  createDashboardUseCases,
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
  const { ports } = world();
  const located = () => Promise.resolve(repositories);
  const dashboard = createDashboardUseCases({
    groups: groupsOver(githubAccess, gitHistory),
    repositories: { options: located, optionsOf: located },
    sprint: ports.sprint,
  });
  return dashboard.groups({ refresh: false });
}
