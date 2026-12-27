import type { AgentEntry } from '@fluxion/people';
import type { PullRequestMetricResult } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { runWithMetricResult } from './cli-metric.js';
import { fakeAgents } from '../../pull-requests/test/domain/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';
import type { CliDependencies } from '../src/program.js';
import { recordingChange } from './recording-change.js';

const QUERY = ['pr', 'agentPrs', 'share', 'monthly', '--since', '2026-02-01'];

const SHARE: PullRequestMetricResult = {
  unit: 'share',
  range: { since: '2026-02-01', until: '2026-02-20' },
  rows: [{ period: '2026-02', n: 5, value: 40, inProgress: true, agents: { agent: 2, judged: 5, unjudged: 0 } }],
};

const ENTRIES: AgentEntry[] = [
  { entry: 'claude', builtIn: true, disabled: true },
  { entry: 'cursor', builtIn: true, disabled: false },
  { entry: 'our-agent', builtIn: false, disabled: false },
];

const run = (dependencies: Partial<CliDependencies>, ...args: string[]) =>
  outcomeOf(fakeDependencies(dependencies), args);

test('printsTheShareWithTheAgentPrsAndTheTotal', async () => {
  const outcome = await runWithMetricResult(SHARE, QUERY);

  expect(outcome.stdout).toBe(
    ['period                 agentPrs (share)  n  agent PRs', '2026-02 (in progress)  40.0%             5  2', ''].join(
      '\n',
    ),
  );
});

test('onlyAuthorIsAskedForAndSaidInTheJson', async () => {
  const outcome = await runWithMetricResult(SHARE, [...QUERY, '--only-author', '--json']);

  expect(outcome.requests[0]).toMatchObject({ metric: 'agentPrs', options: { onlyAuthor: true } });
  expect(JSON.parse(outcome.stdout)).toMatchObject({
    onlyAuthor: true,
    rows: [{ value: 40, agents: { agent: 2, judged: 5, unjudged: 0 } }],
  });
});

test('theHelpListsTheMetric', async () => {
  const outcome = await run({}, 'pr', '--help');

  expect(outcome.stdout).toContain('agentPrs');
});

test('listShowsWhichEntriesAreBuiltInAddedOrDisabled', async () => {
  const outcome = await run({ agents: fakeAgents({ list: () => Promise.resolve(ENTRIES) }) }, 'agent', 'list');

  expect(outcome.stdout).toMatch(/^claude +built in, disabled$/m);
  expect(outcome.stdout).toMatch(/^cursor +built in$/m);
  expect(outcome.stdout).toMatch(/^our-agent +added$/m);
});

test('addPassesTheEntryOnAndSaysItCounts', async () => {
  const { entries, change } = recordingChange(ENTRIES);

  const outcome = await run({ agents: fakeAgents({ add: change }) }, 'agent', 'add', 'Our-Agent');

  expect({ outcome, entries }).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'Our-Agent now counts as an agent.\n' },
    entries: ['Our-Agent'],
  });
});

test('removePassesTheEntryOnAndSaysItNoLongerCounts', async () => {
  const { entries, change } = recordingChange(ENTRIES);

  const outcome = await run({ agents: fakeAgents({ remove: change }) }, 'agent', 'remove', 'claude');

  expect({ outcome, entries }).toEqual({
    outcome: { code: 0, stderr: '', stdout: 'claude no longer counts as an agent.\n' },
    entries: ['claude'],
  });
});

test('resetSaysTheListIsBackToTheBuiltInEntries', async () => {
  const outcome = await run({ agents: fakeAgents({ reset: () => Promise.resolve(ENTRIES) }) }, 'agent', 'reset');

  expect(outcome).toEqual({ code: 0, stderr: '', stdout: 'The agent list is back to the built-in entries.\n' });
});
