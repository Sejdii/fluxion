import { InMemoryAgentListSetting } from '@fluxion/people';
import { Account, InMemoryPullRequestSource } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { composeCli } from '#src/composition.ts';
import { adaptersOver } from '#test/adapters-over.ts';
import { locatorOf } from '#test/fake-locator.ts';
import { outcomeOf } from '#test/run-cli.ts';
import { mergedOn, web } from '#test/module/merged-pull-request.ts';

test('anAddedAgentChangesTheNumbers', async () => {
  const source = new InMemoryPullRequestSource();
  const by = (login: string, day: string, number: number) => ({
    ...mergedOn(day, number),
    author: new Account(login, false),
    commitAuthors: [],
  });
  source.set(web, [by('ann', '2026-03-10', 1), by('our-agent', '2026-03-11', 2)]);
  const agentList = new InMemoryAgentListSetting();
  const repositories = locatorOf('/work', () => [{ path: 'web', repository: web }]);
  const dependencies = composeCli(adaptersOver({ pullRequests: source, repositories, agentList }));
  const range = ['--since', '2026-03-01', '--until', '2026-03-31', '--json'];
  const share = async () => {
    const outcome = await outcomeOf(dependencies, ['pr', 'agentPrs', 'share', 'monthly', ...range]);
    return (JSON.parse(outcome.stdout) as { rows: { value: number }[] }).rows[0]?.value;
  };
  const before = await share();

  const added = await outcomeOf(dependencies, ['agent', 'add', 'our-agent']);

  expect({ added, stored: await agentList.get(), before, after: await share() }).toEqual({
    added: { code: 0, stderr: '', stdout: 'our-agent now counts as an agent.\n' },
    stored: { added: ['our-agent'], disabled: [] },
    before: 0,
    after: 50,
  });
});
