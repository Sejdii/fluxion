import { expect, test } from 'vitest';
import { UsageError } from '@fluxion/insight';
import type { Dashboard, GithubAccess } from '#src/domain/index.ts';
import { mergedOn, web, world, dashboardOver, type WorldPorts } from '#test/domain/dashboard-world.ts';

const april = { since: '2026-04-01', until: '2026-04-30' };
const monthly = { period: 'monthly', ...april };
const ready: GithubAccess = { state: 'ready', hosts: ['github.com'] };
const missing: GithubAccess = { state: 'missing' };

function changingAccess(ports: WorldPorts, ...answers: (GithubAccess | Error)[]) {
  ports.githubAccess = () => {
    const answer = answers.shift()!;
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return dashboardOver(ports);
}

async function availability(useCases: ReturnType<typeof dashboardOver>, refresh = false) {
  return (await useCases.groups({ refresh })).find(({ id }) => id === 'pr')?.available;
}

async function merged(useCases: ReturnType<typeof dashboardOver>) {
  return ((await useCases.read('pr', monthly)) as Dashboard).n;
}

test('theGithubAccessIsReadOnceForTheSession', async () => {
  const useCases = changingAccess(world().ports, ready, missing);
  await availability(useCases);

  expect(await availability(useCases)).toBe(true);
});

test('refreshingTheGroupsReadsTheGithubAccessAgain', async () => {
  const useCases = changingAccess(world().ports, ready, missing);
  await availability(useCases);

  expect(await availability(useCases, true)).toBe(false);
});

test('aFailedReadOfTheGithubAccessIsTriedAgain', async () => {
  const useCases = changingAccess(world().ports, new Error('failed'), ready);
  await expect(availability(useCases)).rejects.toThrow('failed');

  expect(await availability(useCases)).toBe(true);
});

test('theFetchedPullRequestsAreKeptUntilARefresh', async () => {
  const { ports, pullRequests } = world();
  const useCases = dashboardOver(ports);
  await merged(useCases);
  pullRequests.set(web, [mergedOn('2026-04-10'), mergedOn('2026-04-20', 4)]);
  const kept = await merged(useCases);

  await useCases.refresh();

  expect([kept, await merged(useCases)]).toEqual([1, 2]);
});

test('readingAnotherPeriodDoesNotFetchFromTheSourceAgain', async () => {
  const { ports, pullRequests } = world();
  const useCases = dashboardOver(ports);
  await merged(useCases);
  const fetched = pullRequests.fetches;

  await useCases.read('pr', { ...monthly, period: 'weekly' });

  expect(pullRequests.fetches).toBe(fetched);
});

test('refreshingTheGroupsKeepsTheFetchedPullRequests', async () => {
  const { ports, pullRequests } = world();
  const useCases = dashboardOver(ports);
  await merged(useCases);
  pullRequests.set(web, [mergedOn('2026-04-10'), mergedOn('2026-04-20', 4)]);

  await availability(useCases, true);

  expect(await merged(useCases)).toBe(1);
});

test('refreshingReadsTheGithubAccessAgain', async () => {
  const useCases = changingAccess(world().ports, ready, missing);
  await availability(useCases);

  await useCases.refresh();

  expect(await availability(useCases)).toBe(false);
});

test('theSprintPeriodGroupsByTheSetSprint', async () => {
  const { ports, sprint } = world();
  await sprint.set({ start: '2026-04-06', end: '2026-04-17' });

  const dashboard = await dashboardOver(ports).read('pr', { period: 'sprint', ...april });

  expect((dashboard as Dashboard).metrics[0]?.rows.map((row) => row.period)).toContain('2026-04-06');
});

test('anUnknownMetricGroupIsAUsageError', async () => {
  const useCases = dashboardOver(world().ports);

  await expect(useCases.read('nope', monthly)).rejects.toThrow(new UsageError('Unknown metric group "nope"'));
});

function slowToFail() {
  let fail: (error: Error) => void = () => undefined;
  let started: () => void = () => undefined;
  const loading = new Promise<void>((resolve) => (started = resolve));
  const access = new Promise<GithubAccess>((_resolve, reject) => (fail = reject));
  const load = () => (started(), access);
  return { load, loading, fail: () => fail(new Error('failed')) };
}

test('aReadThatFailsAfterARefreshDoesNotDropTheNewerOne', async () => {
  const { ports } = world();
  const slow = slowToFail();
  const answers = [slow.load, () => Promise.resolve(ready), () => Promise.resolve(missing)];
  ports.githubAccess = () => answers.shift()!();
  const useCases = dashboardOver(ports);
  const failed = expect(availability(useCases)).rejects.toThrow('failed');
  await slow.loading;
  await useCases.refresh();
  await availability(useCases);

  slow.fail();
  await failed;

  expect(await availability(useCases)).toBe(true);
});
