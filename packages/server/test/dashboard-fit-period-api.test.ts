import type { DashboardQuery } from '@fluxion/insight';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

async function queryRead(path: string): Promise<DashboardQuery[]> {
  const queries: DashboardQuery[] = [];
  const api = createDashboardServer(
    fakeDependencies({
      dashboard: {
        read: (_groupId, query) => {
          queries.push(query);
          return Promise.reject(new Error('not used'));
        },
      },
    }),
    { staticRoot: '/srv/web' },
  );
  await api.request(path, { method: 'POST' });
  return queries;
}

test.each(['pr', 'git'])('theJobsEndpointOf_%s_AsksToFitThePeriod', async (group) => {
  const queries = await queryRead(`/api/${group}/jobs?period=monthly&fitPeriod=true`);

  expect(queries).toEqual([{ period: 'monthly', fitPeriod: true }]);
});
