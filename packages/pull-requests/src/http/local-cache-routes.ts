import { UsageError, type DashboardUseCases } from '@fluxion/insight';
import {
  addJobPolling,
  answerJob,
  dashboardRequestOf,
  Jobs,
  settledWithin,
  type RouteSettings,
} from '@fluxion/insight/http';
import type { Hono } from 'hono';
import { parseLocationName, type LocalCacheCoverage, type LocalCacheUseCases } from '../domain/index.js';

export interface LocalCacheRouteUseCases {
  dashboard: Pick<DashboardUseCases, 'options'>;
  localCache: Pick<LocalCacheUseCases, 'status' | 'storage' | 'clear' | 'turnAutoSave' | 'saveViewedRange'>;
}

function autoSaveOf(body: unknown): boolean {
  const on = typeof body === 'object' && body !== null && 'on' in body ? body.on : undefined;
  if (typeof on !== 'boolean') throw new UsageError('The body must be {"on": true} or {"on": false}');
  return on;
}

function addDeletionRoutes(app: Hono, localCache: LocalCacheRouteUseCases['localCache']): void {
  app.delete('/api/local-cache/repositories', async (context) => {
    const name = context.req.query('name') ?? '';
    const repository = parseLocationName(name);
    if (!repository) throw new UsageError(`Invalid repository "${name}". Use host/owner/name`);
    await localCache.clear(repository);
    return context.json(await localCache.storage());
  });
  app.delete('/api/local-cache', async (context) => {
    await localCache.clear();
    return context.json(await localCache.storage());
  });
}

function addSaveRoutes(
  app: Hono,
  { dashboard, localCache }: LocalCacheRouteUseCases,
  { quickAnswerMs }: RouteSettings,
): void {
  const jobs = new Jobs<LocalCacheCoverage>();
  app.post('/api/local-cache/jobs', async (context) => {
    const { query } = dashboardRequestOf(context, dashboard.options);
    const job = jobs.start(() => localCache.saveViewedRange(query));
    await settledWithin(job, quickAnswerMs);
    return answerJob(context, job);
  });
  addJobPolling(app, '/api/local-cache/jobs', jobs, 'Unknown save job');
}

export function addLocalCacheRoutes(app: Hono, useCases: LocalCacheRouteUseCases, settings: RouteSettings): void {
  const { localCache } = useCases;
  app.get('/api/local-cache', async (context) => context.json(await localCache.status()));
  app.get('/api/local-cache/storage', async (context) => context.json(await localCache.storage()));
  addDeletionRoutes(app, localCache);
  app.put('/api/local-cache/auto-save', async (context) => {
    const on = autoSaveOf(await context.req.json().catch(() => undefined));
    await localCache.turnAutoSave(on);
    return context.json(await localCache.status());
  });
  addSaveRoutes(app, useCases, settings);
}
