import { fakeLocalCache } from '../../pull-requests/test/domain/use-case-fakes.js';
import { expect, test } from 'vitest';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

async function turn(state: string) {
  const turned: boolean[] = [];
  const dependencies = fakeDependencies({
    localCache: fakeLocalCache({
      turnAutoSave: (on) => {
        turned.push(on);
        return Promise.resolve();
      },
    }),
  });
  return { ...(await outcomeOf(dependencies, ['cache', 'auto', state])), turned };
}

test('cacheAutoOnTurnsAutoSaveOnAndPrintsTheNewState', async () => {
  const outcome = await turn('on');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Auto-save is on: ended months that Fluxion fetches are written to the local cache.\n',
    turned: [true],
  });
});

test('cacheAutoOffTurnsAutoSaveOffAndPrintsTheNewState', async () => {
  const outcome = await turn('off');

  expect(outcome).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Auto-save is off: nothing is written to the local cache unless you save a range.\n',
    turned: [false],
  });
});

test('cacheAutoWithAnythingButOnOrOffIsAUsageError', async () => {
  const outcome = await turn('yes');

  expect(outcome).toMatchObject({ code: 1, turned: [] });
});
