import { rangeQueryOf, type HttpRoutes } from '@fluxion/insight/http';
import type { PullRequestGroup } from '../domain/index.js';
import { addLocalCacheRoutes, type LocalCacheRouteUseCases } from './local-cache-routes.js';

export interface PullRequestRouteUseCases extends LocalCacheRouteUseCases {
  pullRequests: Pick<PullRequestGroup, 'count'>;
}

export function pullRequestRoutes(useCases: PullRequestRouteUseCases): HttpRoutes {
  return (app, settings) => {
    addLocalCacheRoutes(app, useCases, settings);
    app.get('/api/pr/count', async (context) =>
      context.json(await useCases.pullRequests.count(rangeQueryOf(new URL(context.req.url).searchParams))),
    );
  };
}
