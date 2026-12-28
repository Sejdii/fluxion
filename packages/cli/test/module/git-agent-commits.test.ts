import { InMemoryAgentListSetting } from '@fluxion/people';
import { InMemoryGitHistorySource, type CommitActivity } from '@fluxion/git-history';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';

const MARCH = ['--since', '2026-03-01', '--until', '2026-03-31'];
const SHARE = ['git', 'agentCommits', 'share', 'monthly', ...MARCH];
const app = { path: 'app', repository: { host: 'github.com', owner: 'acme', name: 'app' } };

function commit(authorEmail: string, coAuthorEmails: string[] = []): CommitActivity {
  return {
    committedAt: '2026-03-10T10:00:00Z',
    additions: 1,
    deletions: 0,
    isRevert: false,
    authorEmail,
    coAuthorEmails,
  };
}

function runners() {
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/app', [
    commit('bot@acme.dev'),
    commit('ann@acme.dev', ['noreply@anthropic.com']),
    commit('ann@acme.dev'),
    commit('ann@acme.dev'),
  ]);
  return composeCli(
    adaptersOver({
      gitHistory,
      repositories: locatorOf('/work', () => [app]),
      agentList: new InMemoryAgentListSetting({ added: ['bot@acme.dev'], disabled: [] }),
    }),
  );
}

test('theShareIsPrintedAsJsonWithTheCommitsBehindIt', async () => {
  const outcome = await outcomeOf(runners(), [...SHARE, '--json']);

  expect(JSON.parse(outcome.stdout).rows).toEqual([{ period: '2026-03', n: 4, value: 50, detail: '2 of 4 commits' }]);
});

test('onlyAuthorCountsJustTheAgentAuthors', async () => {
  const outcome = await outcomeOf(runners(), [...SHARE, '--only-author', '--json']);

  expect(JSON.parse(outcome.stdout)).toMatchObject({ onlyAuthor: true, rows: [{ value: 25 }] });
});

test('onlyAuthorIsAUsageErrorForOtherGitMetrics', async () => {
  const outcome = await outcomeOf(runners(), ['git', 'commits', 'total', 'monthly', '--only-author']);

  expect(outcome).toMatchObject({ code: 1, stderr: expect.stringContaining('works only with agentCommits') });
});

test('aMetricThatDoesNotAcceptAnOptionSaysSoEvenForAnUnknownValue', async () => {
  const outcome = await outcomeOf(runners(), ['git', 'commits', 'total', 'monthly', '--part', 'bogus']);

  expect(outcome).toMatchObject({ code: 1, stderr: 'error: --part works only with "linesChanged"\n' });
});
