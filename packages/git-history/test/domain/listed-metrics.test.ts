import { expect, test } from 'vitest';
import { listGitHistoryMetrics } from '#src/domain/index.ts';

test('theListedMetricsDescribeGitHistoryWithTheirStatistics', () => {
  expect(listGitHistoryMetrics()).toEqual([
    {
      family: 'git',
      id: 'linesChanged',
      description: expect.stringContaining('not PR size'),
      statistics: ['total', 'perDay', 'weekdays'],
    },
    {
      family: 'git',
      id: 'commits',
      description: expect.stringContaining('merge commits left out'),
      statistics: ['total', 'perDay', 'weekdays'],
    },
    {
      family: 'git',
      id: 'revertRate',
      description: expect.stringContaining('revert commits'),
      statistics: ['share'],
    },
    {
      family: 'git',
      id: 'agentCommits',
      description: expect.stringContaining('agent'),
      statistics: ['share'],
    },
    expect.objectContaining({ id: 'totalLines', statistics: ['total'] }),
  ]);
});
