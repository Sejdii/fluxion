import type { RangeToSave, SaveOutcome } from '@fluxion/pull-requests';
import { expect, test } from 'vitest';
import { fakeLocalCache } from '../../pull-requests/test/domain/use-case-fakes.js';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

const april = { repository: 'ghe.example.com/team/web', days: { since: '2026-04-01', until: '2026-04-30' } };
const saved: SaveOutcome = { status: 'saved', ...april, pullRequests: 1 };
const skipped: SaveOutcome = { status: 'skipped', ...april };

async function save(outcome: SaveOutcome, ...flags: string[]) {
  const requests: RangeToSave[] = [];
  const dependencies = fakeDependencies({
    localCache: fakeLocalCache({
      saveRange: (request, report) => {
        requests.push(request);
        report(outcome);
        return Promise.resolve([outcome]);
      },
    }),
  });
  return { ...(await outcomeOf(dependencies, ['cache', 'save', ...flags])), requests };
}

test('cacheSaveSaysWhatItSaved', async () => {
  const outcome = await save(saved, '--since', '2026-04-01', '--until', '2026-05-20');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'ghe.example.com/team/web 2026-04: saved 1 merged pull requests\nSaved 1, skipped 0\n',
    requests: [{ since: '2026-04-01', until: '2026-05-20', force: false }],
  });
});

test('cacheSaveSaysWhatItSkipped', async () => {
  const outcome = await save(skipped);

  expect(outcome.stdout).toBe(
    'ghe.example.com/team/web 2026-04: skipped, already cached (--force saves it again)\nSaved 0, skipped 1\n',
  );
});

test('cacheSaveWithForceAsksToSaveAgain', async () => {
  const outcome = await save(saved, '--force');

  expect(outcome.requests).toEqual([{ force: true }]);
});
