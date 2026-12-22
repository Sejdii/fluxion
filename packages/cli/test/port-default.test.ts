import {
  DataError,
  InMemoryDefaultPortSetting,
  UsageError,
  type DefaultPort,
  type DefaultPortSetting,
} from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeRunners, type Adapters } from '../src/composition.js';
import type { DashboardUseCase } from '../src/http/dashboard-app.js';
import { runCli } from '../src/program.js';
import { locatorOf } from './fake-locator.js';
import {
  InMemoryAgentListSetting,
  InMemoryAutoSaveSetting,
  InMemoryExportStore,
  InMemoryLocalCache,
  InMemorySprintSetting,
  InMemoryGitHistorySource,
  InMemoryPullRequestSource,
} from '@fluxion/core';

const notSet = (): DefaultPortSetting => new InMemoryDefaultPortSetting();

function adaptersOver(defaultPort: DefaultPortSetting): Adapters {
  return {
    pullRequests: new InMemoryPullRequestSource(),
    repositories: locatorOf('/work', () => []),
    gitHistory: new InMemoryGitHistorySource(),
    githubAccess: () => Promise.resolve({ state: 'ready', hosts: [] }),
    readMigrations: () => Promise.resolve([]),
    exportStore: () => new InMemoryExportStore(),
    localCache: new InMemoryLocalCache(),
    autoSave: new InMemoryAutoSaveSetting(),
    defaultPort,
    sprint: new InMemorySprintSetting(),
    agentList: new InMemoryAgentListSetting(),
    now: () => new Date('2026-05-20T10:00:00Z'),
  };
}

function world(defaultPort: DefaultPortSetting = notSet(), failToStart?: Error) {
  const served: number[] = [];
  const start = (_dashboard: DashboardUseCase, port: number) => {
    served.push(port);
    return failToStart
      ? Promise.reject(failToStart)
      : Promise.resolve({ url: `http://127.0.0.1:${port}`, close: () => Promise.resolve() });
  };
  const runners = composeRunners(adaptersOver(defaultPort), start);
  const run = async (...args: string[]) => {
    const outcome = { code: -1, stdout: '', stderr: '' };
    outcome.code = await runCli(args, runners, {
      stdout: (text) => (outcome.stdout += text),
      stderr: (text) => (outcome.stderr += text),
    });
    return outcome;
  };
  return { defaultPort, served, run };
}

test('withoutAnArgumentItShowsTheBuiltInPort', async () => {
  expect(await world().run('port', 'default')).toEqual({
    code: 0,
    stderr: '',
    stdout: 'Default port: 7437 (built in)\n',
  });
});

test('withoutAnArgumentItShowsAPortYouSet', async () => {
  const { run } = world(new InMemoryDefaultPortSetting(5599));

  expect((await run('port', 'default')).stdout).toBe('Default port: 5599 (set by you)\n');
});

test('withoutAnArgumentItShowsRandomWhenYouSetIt', async () => {
  const { run } = world(new InMemoryDefaultPortSetting('random'));

  expect((await run('port', 'default')).stdout).toBe('Default port: random (set by you)\n');
});

test('aNumberIsStoredAndTheOutputSaysWhenItApplies', async () => {
  const { defaultPort, run } = world();

  const outcome = await run('port', 'default', '5599');

  expect({ outcome, stored: await defaultPort.get() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Default port is now 5599. It applies the next time the dashboard starts.\n',
    },
    stored: 5599,
  });
});

test('randomIsStored', async () => {
  const { defaultPort, run } = world();

  const outcome = await run('port', 'default', 'random');

  expect({ code: outcome.code, stored: await defaultPort.get() }).toEqual({ code: 0, stored: 'random' });
});

test('resetRemovesTheStoredPort', async () => {
  const { defaultPort, run } = world(new InMemoryDefaultPortSetting(5599));

  const outcome = await run('port', 'default', 'reset');

  expect({ outcome, stored: await defaultPort.get() }).toEqual({
    outcome: {
      code: 0,
      stderr: '',
      stdout: 'Default port is back to the built-in 7437. It applies the next time the dashboard starts.\n',
    },
    stored: undefined,
  });
});

test.each([
  ['1024', 1024],
  ['65535', 65535],
])('thePort%sIsAccepted', async (text, port) => {
  const { defaultPort, run } = world();

  await run('port', 'default', text);

  expect(await defaultPort.get()).toBe(port);
});

test.each([['1023'], ['65536'], ['abc'], ['-5'], ['12.5'], ['']])(
  'theValue%sIsAUsageErrorAndStoresNothing',
  async (text) => {
    const { defaultPort, run } = world();

    const outcome = await run('port', 'default', text);

    expect({
      code: outcome.code,
      stderr: outcome.stderr.startsWith('error: Invalid default port'),
      stored: await defaultPort.get(),
    }).toEqual({
      code: 1,
      stderr: true,
      stored: undefined,
    });
  },
);

test('zeroIsRejectedWithAPointerToRandom', async () => {
  const { defaultPort, run } = world();

  const outcome = await run('port', 'default', '0');

  expect({ outcome, stored: await defaultPort.get() }).toEqual({
    outcome: {
      code: 1,
      stdout: '',
      stderr: 'error: Port 0 is not a default port. Use "random" for any free port at each start\n',
    },
    stored: undefined,
  });
});

test('settingTheDefaultNeverStartsTheDashboard', async () => {
  const { served, run } = world();

  await run('port', 'default', '5599');
  await run('port', 'default', 'random');
  await run('port', 'default', 'reset');
  await run('port', 'default');

  expect(served).toEqual([]);
});

test.each<[string, DefaultPort | undefined, string[], number]>([
  ['theBuiltInPortWhenNothingIsSet', undefined, [], 7437],
  ['theStoredDefaultOverTheBuiltInPort', 5599, [], 5599],
  ['randomAsPortZero', 'random', [], 0],
  ['thePortFlagOverAStoredNumber', 5599, ['--port', '4000'], 4000],
  ['thePortFlagOverRandom', 'random', ['--port', '4000'], 4000],
  ['thePortFlagOverTheBuiltInPort', undefined, ['--port', '4000'], 4000],
  ['portZeroOverAStoredNumber', 5599, ['--port', '0'], 0],
])('theDashboardStartsOn_%s', async (_name, stored, flags, expected) => {
  const { served, run } = world(new InMemoryDefaultPortSetting(stored));

  await run(...flags, '--no-open');

  expect(served).toEqual([expected]);
});

test('aStoredValueThatCannotBeUsedIsAUsageErrorThatStopsTheDashboard', async () => {
  const bad: DefaultPortSetting = {
    ...notSet(),
    get: () =>
      Promise.reject(
        new UsageError('Invalid default port in /home/settings.json: "abc". Run fluxion port default reset'),
      ),
  };
  const { served, run } = world(bad);

  const outcome = await run();

  expect({ outcome, served }).toEqual({
    outcome: {
      code: 1,
      stdout: '',
      stderr: 'error: Invalid default port in /home/settings.json: "abc". Run fluxion port default reset\n',
    },
    served: [],
  });
});

test('aBusyPortIsReportedAsADataErrorWithoutFallingBack', async () => {
  const { served, run } = world(notSet(), new DataError('Cannot start the dashboard on port 7437: busy'));

  const outcome = await run();

  expect({ code: outcome.code, stderr: outcome.stderr, served }).toEqual({
    code: 2,
    stderr: 'error: Cannot start the dashboard on port 7437: busy\n',
    served: [7437],
  });
});
