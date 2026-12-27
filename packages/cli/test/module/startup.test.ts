import { DataError } from '@fluxion/insight';
import { gitSandbox, type GitSandbox } from '@fluxion/test-git';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeCli } from '../../src/composition.js';
import { createCli } from '../../src/config.js';
import { adaptersOver } from '../adapters-over.js';
import { outcomeOf } from '../run-cli.js';

let sandbox: GitSandbox;

beforeEach(() => {
  sandbox = gitSandbox();
});

afterEach(() => sandbox.remove());

test('theRealCompositionAnswersAQueryOverTheRepositoriesOfTheFolder', async () => {
  sandbox.repository('app').commit({ on: '2026-03-02T10:00:00Z', files: { 'a.txt': 3 } });
  const dependencies = createCli(sandbox.root, () => new Date('2026-03-20T10:00:00Z'));
  const range = ['--since', '2026-03-01', '--until', '2026-03-20'];

  const outcome = await outcomeOf(dependencies, ['git', 'linesChanged', 'total', 'overall', ...range]);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'period   linesChanged (lines)  added  deleted  n\noverall  3                     3      0        1\n',
  });
});

test('anUnreadableMigrationFileStopsTheDashboardBeforeItStarts', async () => {
  const adapters = adaptersOver({ readMigrations: () => Promise.reject(new DataError('invalid migration file')) });
  const dependencies = composeCli(adapters, () => Promise.reject(new Error('the dashboard started')));

  const served = dependencies.serve({ open: false });

  await expect(served).rejects.toThrow('invalid migration file');
});
