import { expect, test } from 'vitest';
import { commit, gitWorld } from './git-world.js';

function shallowWorld() {
  const { history, run } = gitWorld();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2), commit('2026-03-20T10:00:00Z', 5, 5)]);
  history.set('/work/lib', [commit('2026-03-11T10:00:00Z', 1, 1)]);
  history.markShallow('/work/app');
  return {
    run: () => run('git', 'linesChanged', 'total', 'overall', '--since', '2026-03-01', '--until', '2026-03-31'),
  };
}

test('aShallowRepositoryIsNotedWithItsOldestCommitDate', async () => {
  const { run } = shallowWorld();

  const outcome = await run();

  expect(outcome.stderr).toBe(
    'note: acme/app is a shallow clone: history before 2026-03-10, its oldest commit present, is incomplete, so earlier periods are not a quiet start\n',
  );
});

test('aShallowRepositoryStillGetsItsTable', async () => {
  const { run } = shallowWorld();

  const outcome = await run();

  expect(outcome.code).toBe(0);
  expect(outcome.stdout).toContain('overall');
});

test('noNoteIsPrintedForARepositoryThatIsNotShallow', async () => {
  const { history, run } = gitWorld();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);

  const outcome = await run('git', 'linesChanged', 'total', 'overall', '--repos', 'app');

  expect(outcome.stderr).toBe('');
});

test('theJsonOutputCarriesTheShallowNotes', async () => {
  const { history, run } = gitWorld();
  history.set('/work/app', [commit('2026-03-10T10:00:00Z', 10, 2)]);
  history.markShallow('/work/app');

  const outcome = await run('git', 'linesChanged', 'total', 'overall', '--repos', 'app', '--json');

  expect(JSON.parse(outcome.stdout).shallowNotes).toEqual([
    {
      repository: 'acme/app',
      oldestCommit: '2026-03-10',
      text: expect.stringContaining('acme/app is a shallow clone'),
    },
  ]);
});
