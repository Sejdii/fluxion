import { InMemoryPublicHolidays } from '@fluxion/insight';
import { InMemoryAgentListSetting, NO_AGENT_CHANGES, type AgentListChanges } from '@fluxion/people';
import {
  Account,
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type Actor,
  type FetchedPullRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '#src/domain/index.ts';

export const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
export const now = new Date('2026-03-20T10:00:00Z');

export const ann: Actor = new Account('ann', false);
export const bob: Actor = new Account('bob', false);
export const agentUser: Actor = new Account('Claude', false);
export const agentBot: Actor = new Account('copilot-pull-request-reviewer', true);
export const otherBot: Actor = new Account('dependabot', true);

export const at = (hour: string) => `2026-02-10T${hour}:00:00Z`;
export const commentBy = (actor: Actor, hour: string) => ({ actor, at: at(hour) });

export function pullRequest(overrides: Partial<PullRequestActivity> = {}): PullRequestActivity {
  return {
    number: 1,
    author: ann,
    createdAt: at('08'),
    state: 'merged',
    mergedAt: at('18'),
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    ...overrides,
  };
}

export function portsOf(pullRequests: FetchedPullRequest[], changes: AgentListChanges = NO_AGENT_CHANGES) {
  const source = new InMemoryPullRequestSource();
  source.set(repository, pullRequests);
  return {
    pullRequests: source,
    repositories: new InMemoryRepositoryFinder(repository),
    publicHolidays: new InMemoryPublicHolidays(),
    agentList: new InMemoryAgentListSetting(changes),
  };
}
