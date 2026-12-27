import {
  InMemoryAgentListSetting,
  NO_AGENT_CHANGES,
  type AgentListChanges,
} from '../../../../../people/src/domain/index.js';
import {
  InMemoryPullRequestSource,
  InMemoryRepositoryFinder,
  type Actor,
  type FetchedPullRequest,
  type PullRequestActivity,
  type RepositoryRef,
} from '../../../../src/domain/index.js';

export const repository: RepositoryRef = { host: 'github.com', owner: 'acme', name: 'app' };
export const now = new Date('2026-03-20T10:00:00Z');

export const ann: Actor = { login: 'ann', isBot: false };
export const bob: Actor = { login: 'bob', isBot: false };
export const agentUser: Actor = { login: 'Claude', isBot: false };
export const agentBot: Actor = { login: 'copilot-pull-request-reviewer', isBot: true };
export const otherBot: Actor = { login: 'dependabot', isBot: true };

export const at = (hour: string) => `2026-02-10T${hour}:00:00Z`;
export const commentBy = (actor: Actor, hour: string) => ({ actor, at: at(hour) });

export function pullRequest(overrides: Partial<PullRequestActivity> = {}): PullRequestActivity {
  return {
    number: 1,
    author: ann,
    createdAt: at('08'),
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
    agentList: new InMemoryAgentListSetting(changes),
  };
}
