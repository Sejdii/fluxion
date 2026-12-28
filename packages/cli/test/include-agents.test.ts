import { expect, test } from 'vitest';
import { runWithMetricResult } from '#test/cli-metric.ts';

test('includeAgentsIsAFlagOfTheMetricCommand', async () => {
  const result = { range: { since: '2026-01-01', until: '2026-01-31' }, rows: [] };

  const { requests } = await runWithMetricResult(result, ['pr', 'comments', 'total', 'monthly', '--include-agents']);

  expect(requests).toMatchObject([{ options: { includeAgents: true } }]);
});
