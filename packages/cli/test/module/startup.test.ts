import { DataError } from '@fluxion/core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { composeRunners } from '../../src/composition.js';
import { createRunners } from '../../src/config.js';
import { adaptersOver } from '../adapters-over.js';
import { outcomeOf } from '../run-cli.js';
import { gitCheckout } from './git-checkout.js';

let checkout: ReturnType<typeof gitCheckout>;

beforeEach(() => {
  checkout = gitCheckout();
});

afterEach(() => checkout.remove());

test('theRealRunnersAnswerAQueryOverTheRepositoriesOfTheFolder', async () => {
  checkout.commitFile('2026-03-02T10:00:00Z', 'a.txt', 3);
  const runners = createRunners(checkout.workDir, () => new Date('2026-03-20T10:00:00Z'));
  const range = ['--since', '2026-03-01', '--until', '2026-03-20'];

  const outcome = await outcomeOf(runners, ['git', 'linesChanged', 'total', 'overall', ...range]);

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'period   linesChanged (lines)  added  deleted  n\noverall  3                     3      0        1\n',
  });
});

test('anUnreadableMigrationFileStopsTheDashboardBeforeItStarts', async () => {
  const adapters = adaptersOver({ readMigrations: () => Promise.reject(new DataError('invalid migration file')) });
  const runners = composeRunners(adapters, () => Promise.reject(new Error('the dashboard started')));

  const served = runners.serve({ open: false });

  await expect(served).rejects.toThrow('invalid migration file');
});
