import { expect, test } from 'vitest';
import type { CliMetricResult } from '../src/program.js';
import { runWithMetricResult } from './cli-metric.js';

const result: CliMetricResult = {
  range: { since: '2026-03-01', until: '2026-04-30' },
  rows: [],
  damaged: [{ repository: 'github.com/acme/web', months: ['2026-03', '2026-04'] }],
};

test('aMetricQueryWarnsOnStderrOncePerRepositoryAboutDamagedEntries', async () => {
  const outcome = await runWithMetricResult(result, ['pr', 'prsMerged', 'total', 'monthly']);

  expect({ code: outcome.code, stderr: outcome.stderr }).toEqual({
    code: 0,
    stderr:
      'warning: 2 cached months of github.com/acme/web (2026-03, 2026-04) could not be read and were fetched again ' +
      'from GitHub. The files were replaced.\n',
  });
});
