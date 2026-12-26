import { InMemoryDefaultPortSetting } from '@fluxion/core';
import type { RunningServer, ServerDependencies } from '@fluxion/server';
import { afterEach, expect, test } from 'vitest';
import { composeCli, startDashboard } from '../../src/composition.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';

const checkouts = ['web', 'api'].map((name) => ({
  path: name,
  repository: { host: 'github.com', owner: 'acme', name },
}));
const servers: RunningServer[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

async function start(dependencies: ServerDependencies, port: number): Promise<RunningServer> {
  const server = await startDashboard(dependencies, port);
  servers.push(server);
  return server;
}

async function answerOf(path: string): Promise<unknown> {
  return (await fetch(`${servers[0]?.url}${path}`)).json();
}

test('theCommandWithoutASubcommandServesTheChosenRepositoriesAndScheduleAndPrintsTheUrl', async () => {
  const repositories = locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path)));
  const adapters = adaptersOver({ repositories, defaultPort: new InMemoryDefaultPortSetting('random') });

  const outcome = await outcomeOf(composeCli(adapters, start), [
    '--no-open',
    '--repos',
    'web',
    '--timezone',
    'Europe/Warsaw',
  ]);

  expect({
    outcome,
    calendar: await answerOf('/api/calendar'),
    repositories: await answerOf('/api/repositories'),
  }).toEqual({
    outcome: { code: 0, stderr: '', stdout: `Fluxion dashboard: ${servers[0]?.url}\n` },
    calendar: { timeZone: 'Europe/Warsaw' },
    repositories: { repositories: [{ host: 'github.com', name: 'acme/web', path: 'web' }] },
  });
});
