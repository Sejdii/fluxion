import { createDashboardUseCases, type Repository } from '@fluxion/insight';
import { createPullRequestGroup, type GithubAccess } from '#src/domain/index.ts';
import { world } from '#test/domain/dashboard-world.ts';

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
