import { isAbsolute } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import type { DashboardProgress, GroupResult } from '@fluxion/insight';
import {
  addJobPolling,
  answerError,
  answerStartedJob,
  dashboardRequestOf,
  Jobs,
  groupsRequestOf,
} from '@fluxion/insight/http';
import { Hono } from 'hono';
import type { ServerDependencies } from '#src/server-dependencies.ts';

const QUICK_ANSWER_MS = 1000;

function addJobRoutes(app: Hono, { dashboard }: ServerDependencies, quickAnswerMs: number): void {
  dashboard.groupIds.forEach((id) => {
    const jobs = new Jobs<GroupResult, DashboardProgress>();
    app.post(`/api/${id}/jobs`, async (context) => {
      const { query, refresh } = dashboardRequestOf(context, dashboard.options);
      if (refresh) await dashboard.refresh();
      return answerStartedJob(context, jobs, (onProgress) => dashboard.read(id, query, onProgress), quickAnswerMs);
    });
    addJobPolling(app, `/api/${id}/jobs`, jobs, 'Unknown dashboard job');
  });
}

function addGroupsRoute(app: Hono, { dashboard }: ServerDependencies): void {
  app.get('/api/groups', async (context) => context.json({ groups: await dashboard.groups(groupsRequestOf(context)) }));
}

export interface DashboardAppOptions {
  staticRoot: string;
  quickAnswerMs?: number;
}

export function createDashboardApp(dependencies: ServerDependencies, options: DashboardAppOptions): Hono {
  const { staticRoot, quickAnswerMs = QUICK_ANSWER_MS } = options;
  if (!isAbsolute(staticRoot)) throw new Error(`Static root must be an absolute path, got "${staticRoot}"`);
  const app = new Hono();
  const { dashboard, routes } = dependencies;
  addJobRoutes(app, dependencies, quickAnswerMs);
  routes.forEach((addRoutes) => addRoutes(app, { quickAnswerMs }));
  app.get('/api/calendar', (context) => context.json({ timeZone: dashboard.timeZone }));
  addGroupsRoute(app, dependencies);
  app.get('/api/repositories', async (context) => context.json({ repositories: await dashboard.repositories() }));
  app.onError(answerError);
  app.use('*', serveStatic({ root: staticRoot }));
  return app;
}
