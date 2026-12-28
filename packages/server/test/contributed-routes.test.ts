import { DataError } from '@fluxion/insight';
import type { HttpRoutes } from '@fluxion/insight/http';
import { expect, test } from 'vitest';
import { createDashboardServer } from '#src/index.ts';
import { fakeDependencies } from '#test/fake-dependencies.ts';

const product: HttpRoutes = (app, { quickAnswerMs }) => {
  app.get('/api/product', (context) => context.json({ quickAnswerMs }));
  app.get('/api/product/failure', () => {
    throw new DataError('unreadable');
  });
};

function server() {
  return createDashboardServer(fakeDependencies({ routes: [product] }), { staticRoot: '/srv/web', quickAnswerMs: 5 });
}

test('theServerHostsTheRoutesAProductContributes', async () => {
  const response = await server().request('/api/product');

  expect([response.status, await response.json()]).toEqual([200, { quickAnswerMs: 5 }]);
});

test('anErrorOfAContributedRouteIsAnsweredLikeAnyOther', async () => {
  const response = await server().request('/api/product/failure');

  expect([response.status, await response.json()]).toEqual([502, { error: 'unreadable' }]);
});
