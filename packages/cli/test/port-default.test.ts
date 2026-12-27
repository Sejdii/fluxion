import { DataError, UsageError } from '@fluxion/insight';
import type { DashboardPortUseCases, DefaultPort, ShownDefaultPort } from '@fluxion/workspace';
import { expect, test } from 'vitest';
import { fakeDashboardPort } from '../../pull-requests/test/domain/use-case-fakes.js';
import type { CliDependencies } from '../src/program.js';
import { fakeDependencies } from './fake-dependencies.js';
import { outcomeOf } from './run-cli.js';

function world(port: Partial<DashboardPortUseCases> = {}, others: Partial<CliDependencies> = {}) {
  const stored: (DefaultPort | 'reset')[] = [];
  const dependencies = fakeDependencies({
    dashboardPort: fakeDashboardPort({
      set: (chosen) => {
        stored.push(chosen);
        return Promise.resolve();
      },
      reset: () => {
        stored.push('reset');
        return Promise.resolve();
      },
      ...port,
    }),
    ...others,
  });
  return { stored, run: (...args: string[]) => outcomeOf(dependencies, args) };
}

function showing(shown: ShownDefaultPort) {
  return world({ show: () => Promise.resolve(shown) });
}

test('withoutAnArgumentItShowsTheBuiltInPort', async () => {
  expect(await showing({ port: 7437, builtIn: true }).run('port', 'default')).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Default port: 7437 (built in)\n',
  });
});

test('withoutAnArgumentItShowsAPortYouSet', async () => {
  const { run } = showing({ port: 5599, builtIn: false });

  expect((await run('port', 'default')).stdout).toBe('Default port: 5599 (set by you)\n');
});

test('withoutAnArgumentItShowsRandomWhenYouSetIt', async () => {
  const { run } = showing({ port: 'random', builtIn: false });

  expect((await run('port', 'default')).stdout).toBe('Default port: random (set by you)\n');
});

test('aNumberIsStoredAndTheOutputSaysWhenItApplies', async () => {
  const { stored, run } = world();

  const outcome = await run('port', 'default', '5599');

  expect({ outcome, stored }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Default port is now 5599. It applies the next time the dashboard starts.\n',
    },
    stored: [5599],
  });
});

test('randomIsStored', async () => {
  const { stored, run } = world();

  const outcome = await run('port', 'default', 'random');

  expect({ code: outcome.code, stored }).toEqual({ code: 0, stored: ['random'] });
});

test('resetRemovesTheStoredPort', async () => {
  const { stored, run } = world();

  const outcome = await run('port', 'default', 'reset');

  expect({ outcome, stored }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Default port is back to the built-in 7437. It applies the next time the dashboard starts.\n',
    },
    stored: ['reset'],
  });
});

test.each([
  ['1024', 1024],
  ['65535', 65535],
])('thePort%sIsAccepted', async (text, port) => {
  const { stored, run } = world();

  await run('port', 'default', text);

  expect(stored).toEqual([port]);
});

test.each([['1023'], ['65536'], ['abc'], ['-5'], ['12.5'], ['']])(
  'theValue%sIsAUsageErrorAndStoresNothing',
  async (text) => {
    const { stored, run } = world();

    const outcome = await run('port', 'default', text);

    expect({
      code: outcome.code,
      stderr: outcome.stderr.startsWith('error: Invalid default port'),
      stored,
    }).toEqual({
      code: 1,
      stderr: true,
      stored: [],
    });
  },
);

test('zeroIsRejectedWithAPointerToRandom', async () => {
  const { stored, run } = world();

  const outcome = await run('port', 'default', '0');

  expect({ outcome, stored }).toEqual({
    outcome: {
      code: 1,
      stdout: '',
      stderr: 'error: Port 0 is not a default port. Use "random" for any free port at each start\n',
    },
    stored: [],
  });
});

test('aStoredValueThatCannotBeUsedIsAUsageErrorThatStopsTheDashboard', async () => {
  const message = 'Invalid default port in /home/settings.json: "abc". Run fluxion port default reset';
  const { run } = world({}, { serve: () => Promise.reject(new UsageError(message)) });

  expect(await run()).toEqual({ code: 1, stdout: '', stderr: `error: ${message}\n` });
});

test('aBusyPortExitsAsADataError', async () => {
  const { run } = world(
    {},
    { serve: () => Promise.reject(new DataError('Cannot start the dashboard on port 7437: busy')) },
  );

  expect(await run()).toEqual({
    code: 2,
    stdout: '',
    stderr: 'error: Cannot start the dashboard on port 7437: busy\n',
  });
});
