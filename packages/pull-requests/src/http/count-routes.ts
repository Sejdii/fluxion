import { rangeRequestOf } from '@fluxion/insight/http';
import type { Hono } from 'hono';
import type { PullRequestGroup } from '../domain/index.js';

export interface CountRouteUseCases {
  pullRequests: Pick<PullRequestGroup, 'count'>;
}

export function addCountRoutes(app: Hono, { pullRequests }: CountRouteUseCases): void {
  app.get('/api/pr/count', async (context) => context.json(await pullRequests.count(rangeRequestOf(context))));
}
