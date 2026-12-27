import type { HttpRoutes } from '@fluxion/insight/http';
import { addCountRoutes, type CountRouteUseCases } from './count-routes.ts';
import { addLocalCacheRoutes, type LocalCacheRouteUseCases } from './local-cache-routes.ts';

export type PullRequestRouteUseCases = CountRouteUseCases & LocalCacheRouteUseCases;

export function pullRequestRoutes(useCases: PullRequestRouteUseCases): HttpRoutes {
  return (app, settings) => {
    addLocalCacheRoutes(app, useCases, settings);
    addCountRoutes(app, useCases);
  };
}
