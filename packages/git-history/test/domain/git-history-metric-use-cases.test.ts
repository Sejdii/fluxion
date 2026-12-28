import { InMemoryPublicHolidays } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { InMemorySprintSetting } from '@fluxion/insight';
import { InMemoryAgentListSetting } from '@fluxion/people';
import { IN_MEMORY_WORK_FOLDER, InMemoryRepositoryLocator } from '@fluxion/workspace';
import { createGitHistoryMetricUseCases, InMemoryGitHistorySource } from '#src/domain/index.ts';
import { commit } from '#test/domain/git-read.ts';

function metrics() {
  const gitHistory = new InMemoryGitHistorySource();
  gitHistory.set('/work/web', [commit('2026-05-06T10:00:00Z', 3, 0)]);
  return createGitHistoryMetricUseCases({
    gitHistory,
    repositories: new InMemoryRepositoryLocator(IN_MEMORY_WORK_FOLDER, () => [{ path: 'web', name: 'acme/web' }]),
    agentList: new InMemoryAgentListSetting(),
    sprint: new InMemorySprintSetting({ start: '2026-05-04', end: '2026-05-15' }),
    publicHolidays: new InMemoryPublicHolidays(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  });
}

test('aGitMetricReadsTheCommitsOfTheLocatedRepository', async () => {
  const may = { statistic: 'total', period: 'sprint', since: '2026-05-04', until: '2026-05-17' };

  const result = await metrics().query({ family: 'git', metric: 'linesChanged', ...may });

  expect(result.rows.map(({ value }) => value)).toEqual([3]);
});
