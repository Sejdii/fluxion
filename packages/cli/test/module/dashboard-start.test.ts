import { InMemoryDefaultPortSetting } from '@fluxion/workspace';
import type { RunningServer, ServerDependencies } from '@fluxion/server';
import { afterEach, expect, test } from 'vitest';
import { composeCli, startDashboard } from '../../src/composition.ts';
import { adaptersOver } from '../adapters-over.ts';
import { locatorOf } from '../fake-locator.ts';
import { outcomeOf, printed } from '../run-cli.ts';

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

async function answerOfTheStartedServer(path: string): Promise<unknown> {
  return (await fetch(`${servers[0]?.url}${path}`)).json();
}

async function served(...args: string[]) {
  const repositories = locatorOf('/work', (paths) => checkouts.filter(({ path }) => !paths || paths.includes(path)));
  const adapters = adaptersOver({ repositories, defaultPort: new InMemoryDefaultPortSetting('random') });
  return outcomeOf(composeCli(adapters, start), ['--no-open', ...args]);
}

test('theCommandWithoutASubcommandServesTheDashboardAndPrintsItsUrl', async () => {
  const outcome = await served('--port', '0');

  expect(outcome).toEqual(printed(`Fluxion dashboard: ${servers[0]?.url}\n`));
  expect(await answerOfTheStartedServer('/api/calendar')).toEqual({ timeZone: null });
});

test('theReposFlagChoosesTheRepositoriesOfTheDashboard', async () => {
  await served('--repos', 'web');

  expect(await answerOfTheStartedServer('/api/repositories')).toEqual({
    repositories: [{ host: 'github.com', name: 'acme/web', path: 'web' }],
  });
});

test('theWorkFlagsSetTheScheduleOfTheDashboard', async () => {
  await served('--timezone', 'Europe/Warsaw');

  expect(await answerOfTheStartedServer('/api/calendar')).toEqual({ timeZone: 'Europe/Warsaw' });
});
