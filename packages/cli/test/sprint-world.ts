import {
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
  type CommitActivity,
  type PullRequestActivity,
  type SprintSetting,
} from '@fluxion/core';
import { composeRunners, type Adapters } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';
import { adaptersOver } from './adapters-over.js';

export const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };
const ann = { login: 'ann', isBot: false };
const bob = { login: 'bob', isBot: false };
export const TWO_WEEKS = new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' });

function pullRequest(number: number, mergedAt: string): PullRequestActivity {
  return {
    number,
    author: ann,
    createdAt: '2026-01-01T00:00:00Z',
    mergedAt,
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [{ actor: bob, at: '2026-01-02T00:00:00Z' }],
    reviewComments: [],
    reviews: [],
  };
}

function commit(committedAt: string): CommitActivity {
  return { committedAt, additions: 1, deletions: 0, isRevert: false };
}

export function sprintAdapters<Overrides extends Partial<Adapters>>(overrides: Overrides) {
  return adaptersOver({ repositories: locatorOf('/work', () => [checkout]), ...overrides });
}

function sprintRunners(
  source: InMemoryPullRequestSource,
  history: InMemoryGitHistorySource,
  sprint: SprintSetting,
  now: Date,
) {
  return composeRunners(
    sprintAdapters({
      pullRequests: source,
      gitHistory: history,
      githubAccess: () => Promise.resolve({ state: 'missing' }),
      sprint,
      now: () => now,
    }),
  );
}

export function world(sprint: SprintSetting = new InMemorySprintSetting(), now = new Date('2026-05-20T10:00:00Z')) {
  const source = new InMemoryPullRequestSource();
  const history = new InMemoryGitHistorySource();
  const runners = sprintRunners(source, history, sprint, now);
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return {
    sprint,
    run,
    merged: (...dates: string[]) =>
      source.set(
        checkout.repository,
        dates.map((date, index) => pullRequest(index + 1, `${date}T12:00:00Z`)),
      ),
    committed: (...instants: string[]) => history.set('/work/app', instants.map(commit)),
  };
}
