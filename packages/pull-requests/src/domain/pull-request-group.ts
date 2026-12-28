import type { CachingPullRequestSource } from '#src/domain/local-cache/caching-pull-request-source.ts';
import type { RequestedWorkSchedule } from '@fluxion/insight';
import { queryPullRequestCount, type PullRequestCount } from '#src/domain/features/count/count-query.ts';
import { queryDashboard } from '#src/domain/features/dashboard/dashboard-query.ts';
import type { GroupListing, MetricGroup, Repository } from '@fluxion/insight';
import { knownOptions } from '#src/domain/metrics/metric-option.ts';
import { chartCountOf, infosOf } from '#src/domain/metrics/registry.ts';
import type { PullRequestSource } from '#src/domain/source/pull-request-source.ts';
import { scheduleOverride } from '@fluxion/insight';
import { pullRequestViewOf, type PullRequestViewPorts } from '#src/domain/pull-request-view.ts';
import { sessionCached } from '#src/domain/session-cached.ts';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface CountQuery {
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: RequestedWorkSchedule;
}

export interface PullRequestGroup extends MetricGroup {
  count(query: CountQuery): Promise<PullRequestCount>;
}

export interface PullRequestGroupPorts extends PullRequestViewPorts {
  fetchedActivity: PullRequestSource & Pick<CachingPullRequestSource, 'clear'>;
  githubAccess(): Promise<GithubAccess>;
  now(): Date;
}

const listing: GroupListing = {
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
};

async function unavailableReasonOf(
  { name, host }: Repository,
  github: () => Promise<GithubAccess>,
): Promise<string | undefined> {
  if (!host) return `${name} has no remote, so its pull requests cannot be read`;
  const access = await github();
  if (access.state === 'missing')
    return `${name} needs the gh CLI, which was not found. Install it from https://cli.github.com`;
  if (access.state === 'loggedOut') return `${name} needs gh to be logged in. Run \`gh auth login\``;
  if (!access.hosts.some((known) => known.toLowerCase() === host.toLowerCase()))
    return `${name} has its remote on ${host}, which gh is not logged in to or which is not GitHub`;
  return undefined;
}

export function createPullRequestGroup(ports: PullRequestGroupPorts): PullRequestGroup {
  const view = pullRequestViewOf(ports);
  const github = sessionCached(() => ports.githubAccess());
  const scheduleOf = scheduleOverride(ports.start?.workSchedule);
  return {
    listing,
    unavailableReason: (repository) => unavailableReasonOf(repository, github.get),
    read: async ({ repos, options, ...request }, onProgress) => {
      const query = { family: 'pr', ...request, options: knownOptions(options) };
      return queryDashboard(view.portsOf(repos), query, ports.now(), onProgress);
    },
    count: async ({ repos, workSchedule, ...query }) =>
      queryPullRequestCount(view.portsOf(repos), { ...query, ...scheduleOf(workSchedule) }, ports.now()),
    recheckAvailability: github.clear,
    refresh: () => {
      github.clear();
      return ports.fetchedActivity.clear();
    },
  };
}
