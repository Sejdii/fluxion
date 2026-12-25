import { fakeLocalCache } from '../../core/test/use-case-fakes.js';
import { expect, test } from 'vitest';
import { fakeRunners } from './fake-runners.js';
import { outcomeOf } from './run-cli.js';

async function turn(state: string) {
  const turned: boolean[] = [];
  const runners = fakeRunners({
    localCache: fakeLocalCache({
      turnAutoSave: (on) => {
        turned.push(on);
        return Promise.resolve();
      },
    }),
  });
  return { ...(await outcomeOf(runners, ['cache', 'auto', state])), turned };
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
