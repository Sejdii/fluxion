import {
  createDashboardUseCases,
  createPullRequestGroup,
  type GithubAccess,
  type Repository,
} from '../../src/index.js';
import { world } from '../use-cases/dashboard-world.js';

export function groupsOver(githubAccess: () => Promise<GithubAccess>) {
  const { ports } = world();
  return [createPullRequestGroup({ ...ports, githubAccess })];
}

export function groupAvailability(repositories: Repository[], githubAccess: () => Promise<GithubAccess>) {
  const { ports } = world();
  const located = () => Promise.resolve(repositories);
  const dashboard = createDashboardUseCases({
    groups: groupsOver(githubAccess),
    repositories: { options: located, optionsOf: located },
    sprint: ports.sprint,
  });
  return dashboard.groups({ refresh: false });
}
