import { expect, test } from 'vitest';
import { createGitHistoryMetricUseCases } from '#src/domain/index.ts';
import { commit, ports, sprintOf, historyOf, finding } from '#test/domain/git-read.ts';

function metrics() {
  const gitPorts = ports({
    history: historyOf({ '/work/web': [commit('2026-05-06T10:00:00Z', 3, 0)] }),
    repositories: finding({ path: 'web', name: 'acme/web' }),
  });
  return createGitHistoryMetricUseCases({ ...gitPorts, sprint: sprintOf({ start: '2026-05-04', end: '2026-05-15' }) });
}

test('aGitMetricReadsTheCommitsOfTheLocatedRepository', async () => {
  const may = { statistic: 'total', period: 'sprint', since: '2026-05-04', until: '2026-05-17' };

  const result = await metrics().query({ family: 'git', metric: 'linesChanged', ...may });

  expect(result.rows.map(({ value }) => value)).toEqual([3]);
});
