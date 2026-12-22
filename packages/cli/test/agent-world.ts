import { InMemoryAgentListSetting, InMemoryPullRequestSource, type PullRequestActivity } from '@fluxion/core';
import { composeDashboard, composeRunners } from '../src/composition.js';
import { createDashboardApp } from '../src/http/dashboard-app.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';
import { adaptersOver } from './adapters-over.js';

const checkout = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };

function pullRequest(number: number, author: string, coAuthor: string): PullRequestActivity {
  return {
    number,
    author: { login: author, isBot: false },
    createdAt: '2026-02-01T00:00:00Z',
    mergedAt: '2026-02-10T12:00:00Z',
    additions: 1,
    deletions: 0,
    draftEvents: [],
    comments: [],
    reviewComments: [],
    reviews: [],
    commitAuthors: [{ login: coAuthor, email: `${coAuthor}@acme.dev` }],
  };
}

export const MIXED = [
  pullRequest(1, 'claude', 'claude'),
  pullRequest(2, 'ann', 'claude'),
  pullRequest(3, 'ann', 'our-agent'),
  pullRequest(4, 'ann', 'ann'),
  pullRequest(5, 'ann', 'ann'),
];

function agentAdapters(agentList: InMemoryAgentListSetting) {
  const source = new InMemoryPullRequestSource();
  source.set(checkout.repository, MIXED);
  return adaptersOver({
    pullRequests: source,
    repositories: locatorOf('/work', () => [checkout]),
    agentList,
    now: () => new Date('2026-02-20T10:00:00Z'),
  });
}

export function cliWorld(agentList = new InMemoryAgentListSetting()) {
  const runners = composeRunners(agentAdapters(agentList));
  return async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
}

export async function apiWorld(agentList = new InMemoryAgentListSetting()) {
  return createDashboardApp(await composeDashboard(agentAdapters(agentList), {}), '/srv/web');
}
