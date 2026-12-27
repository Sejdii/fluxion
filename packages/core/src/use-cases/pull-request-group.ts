import type { CachingPullRequestSource } from '../caching/caching-pull-request-source.js';
import type { WorkSchedule } from '@fluxion/insight';
import { queryPullRequestCount, type PullRequestCount } from '../features/count/count-query.js';
import { queryDashboard } from '../features/dashboard/dashboard-query.js';
import type { GroupListing, MetricGroup, Repository } from '@fluxion/insight';
import { metricOptionsFrom } from '../metrics/metric-option.js';
import { chartCountOf, infosOf } from '../metrics/registry.js';
import type { PullRequestSource } from '../source/pull-request-source.js';
import { scheduleOverride } from '@fluxion/insight';
import { pullRequestViewOf, type PullRequestViewPorts } from './pull-request-view.js';
import { sessionCached } from './session-cached.js';

export type GithubAccess = { state: 'missing' } | { state: 'loggedOut' } | { state: 'ready'; hosts: readonly string[] };

export interface CountQuery {
  since?: string;
  until?: string;
  repos?: string[];
  workSchedule?: WorkSchedule | null;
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

export function createPullRequestGroup(ports: PullRequestGroupPorts): PullRequestGroup {
  const view = pullRequestViewOf(ports);
  const github = sessionCached(() => ports.githubAccess());
  const scheduleOf = scheduleOverride(ports.start?.workSchedule);
  return {
    listing,
    unavailableReason: (repository) => unavailableReasonOf(repository, github.get),
    read: async ({ repos, options, ...request }, onProgress) => {
      const query = { family: 'pr', ...request, options: metricOptionsFrom(({ name }) => options?.[name]) };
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
