import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryDefaultPortSetting,
  InMemoryExportStore,
  InMemoryGitHistorySource,
  InMemoryLocalCache,
  InMemoryPullRequestSource,
  InMemorySprintSetting,
  type CommitActivity,
  type PullRequestActivity,
  type SprintSetting,
} from '@fluxion/core';
import { composeRunners } from '../src/composition.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';

const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };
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

function adaptersOver(
  source: InMemoryPullRequestSource,
  history: InMemoryGitHistorySource,
  sprint: SprintSetting,
  now: Date,
) {
  return {
    pullRequests: source,
    gitHistory: history,
    repositories: locatorOf('/work', () => [checkout]),
    githubAccess: () => Promise.resolve({ state: 'missing' as const }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort: new InMemoryDefaultPortSetting(),
    sprint,
    agentList: new InMemoryAgentListSetting(),
    now: () => now,
  };
}

export function world(sprint: SprintSetting = new InMemorySprintSetting(), now = new Date('2026-05-20T10:00:00Z')) {
  const source = new InMemoryPullRequestSource();
  const history = new InMemoryGitHistorySource();
  const runners = composeRunners(adaptersOver(source, history, sprint, now));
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
