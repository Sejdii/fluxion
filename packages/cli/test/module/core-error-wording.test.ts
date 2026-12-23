import { InMemoryExportStore, InMemoryPullRequestSource, type Migration, type RepositoryRef } from '@fluxion/core';
import { expect, test } from 'vitest';
import { composeDashboard, composeRunners, type Adapters } from '../../src/composition.js';
import { createDashboardApp } from '../../src/http/dashboard-app.js';
import { adaptersOver } from '../adapters-over.js';
import { locatorOf } from '../fake-locator.js';
import { outcomeOf } from '../run-cli.js';

const web: RepositoryRef = { host: 'new.ghe.com', owner: 'team', name: 'web' };
const oldApi: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'api' };
const oldWeb: RepositoryRef = { host: 'old.example.com', owner: 'team', name: 'web' };

const REVERSED = { since: '2026-03-02', until: '2026-03-01' };
const APRIL = { since: '2026-02-01', until: '2026-04-30' };

function checkoutsOf(...repositories: RepositoryRef[]) {
  return locatorOf('/work', () => repositories.map((repository) => ({ path: repository.name, repository })));
}

function onTwoHosts(): Adapters {
  const migration: Migration = {
    repository: web,
    from: '2026-03-10',
    former: [{ repository: oldApi, until: '2026-03-07' }],
  };
  return adaptersOver({
    repositories: checkoutsOf(web, oldApi),
    readMigrations: () => Promise.resolve([migration]),
  });
}

function withAStaleExport(): Adapters {
  const store = new InMemoryExportStore();
  store.put('web.json', { repository: oldWeb, until: '2026-03-06', pullRequests: [] });
  const migration: Migration = {
    repository: web,
    from: '2026-03-10',
    former: [{ repository: oldWeb, until: '2026-03-07', file: 'web.json' }],
  };
  const source = new InMemoryPullRequestSource();
  source.set(web, []);
  return adaptersOver({
    pullRequests: source,
    repositories: checkoutsOf(web),
    readMigrations: () => Promise.resolve([migration]),
    exportStore: () => store,
  });
}

function printedBy(adapters: Adapters, period: string, range: typeof APRIL) {
  const query = ['pr', 'prsMerged', 'total', period, '--since', range.since, '--until', range.until];
  return outcomeOf(composeRunners(adapters), query);
}

async function answeredBy(adapters: Adapters, period: string, range: typeof APRIL) {
  const api = createDashboardApp(await composeDashboard(adapters, {}), '/srv/web');
  const query = `period=${period}&since=${range.since}&until=${range.until}`;
  const response = await api.request(`/api/pr/jobs?${query}`, { method: 'POST' });
  return { status: response.status, body: (await response.json()) as unknown };
}

const failure = (code: number, message: string) => ({ code, stdout: '', stderr: `error: ${message}\n` });

const HOSTS = 'new.ghe.com: team/web; old.example.com: team/api';
const HINT =
  '. The migration declaration names old.example.com/team/api as a former repository; point the remote of its clone to the current repository';
const STALE =
  'team/web: former repository old.example.com/team/web: Export web.json is complete through 2026-03-06, but is needed through 2026-03-07';

test('theCliNamesItsFlagsForAReversedRange', async () => {
  const outcome = await printedBy(adaptersOver({}), 'monthly', REVERSED);

  expect(outcome).toEqual(failure(1, '--since 2026-03-02 is after --until 2026-03-01'));
});

test('theApiNamesTheDaysOfAReversedRange', async () => {
  const answer = await answeredBy(adaptersOver({}), 'monthly', REVERSED);

  expect(answer).toEqual({
    status: 400,
    body: { error: 'The first day 2026-03-02 is after the last day 2026-03-01' },
  });
});

test('theCliNamesTheReposFlagForMixedHosts', async () => {
  const outcome = await printedBy(onTwoHosts(), 'monthly', APRIL);

  expect(outcome).toEqual(
    failure(1, `Repositories must all be on the same host. ${HOSTS}. Choose one host with --repos${HINT}`),
  );
});

test('theApiAsksForRepositoriesFromOneHost', async () => {
  const answer = await answeredBy(onTwoHosts(), 'monthly', APRIL);

  expect(answer).toEqual({
    status: 400,
    body: {
      error: `Repositories must all be on the same host. ${HOSTS}. Choose repositories from one host${HINT}`,
    },
  });
});

test('theCliNamesTheExportCommandForAStaleExport', async () => {
  const outcome = await printedBy(withAStaleExport(), 'monthly', APRIL);

  expect(outcome).toEqual(failure(2, `${STALE}. Run \`fluxion migration export\` with --force`));
});

test('theApiAsksForTheExportToBeReplaced', async () => {
  const answer = await answeredBy(withAStaleExport(), 'monthly', APRIL);

  expect(answer).toEqual({
    status: 502,
    body: { error: `${STALE}. Export the former repository again, replacing this export` },
  });
});

test('theCliNamesTheSprintCommandWhenNoSprintIsSet', async () => {
  const outcome = await printedBy(adaptersOver({}), 'sprint', APRIL);

  expect(outcome).toEqual(failure(1, 'No sprint is set. Run fluxion sprint set <start> <end> first'));
});

test('theApiAsksForASprintWhenNoneIsSet', async () => {
  const answer = await answeredBy(adaptersOver({}), 'sprint', APRIL);

  expect(answer).toEqual({ status: 400, body: { error: 'No sprint is set. Set a sprint first' } });
});
