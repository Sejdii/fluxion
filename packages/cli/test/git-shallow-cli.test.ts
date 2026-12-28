import { expect, test } from 'vitest';
import type { GitMetricResult, ShallowNote } from '@fluxion/git-history';
import { runWithMetricResult } from '#test/cli-metric.ts';

const result: GitMetricResult = {
  range: { since: '2026-03-01', until: '2026-03-31' },
  rows: [{ period: 'overall', n: 1, value: 12, added: 10, deleted: 2, changed: 12 }],
};
const note: ShallowNote = { repository: 'acme/app', oldestCommit: '2026-03-10', text: 'acme/app is a shallow clone' };
const shallow: GitMetricResult = { ...result, shallowNotes: [note] };
const query = ['git', 'linesChanged', 'total', 'overall'];

test('aShallowNoteIsPrintedOnStderr', async () => {
  const outcome = await runWithMetricResult(shallow, query);

  expect(outcome.stderr).toBe('note: acme/app is a shallow clone\n');
});

test('aShallowRepositoryStillGetsItsTable', async () => {
  const outcome = await runWithMetricResult(shallow, query);

  expect(outcome.code).toBe(0);
  expect(outcome.stdout).toContain('overall');
});

test('noNoteIsPrintedForARepositoryThatIsNotShallow', async () => {
  const outcome = await runWithMetricResult(result, query);

  expect(outcome.stderr).toBe('');
});

test('theJsonOutputCarriesTheShallowNotes', async () => {
  const outcome = await runWithMetricResult(shallow, [...query, '--json']);

  expect(JSON.parse(outcome.stdout).shallowNotes).toEqual([note]);
});
